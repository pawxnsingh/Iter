"""GitHub grants. Database work is always outside the provider calls."""

import time
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any
from uuid import UUID

import httpx
import jwt
from config import AuthSettings
from cryptography.fernet import InvalidToken
from db.auth import Identity, LoginSession
from db.workspaces import Installation, Repository
from fastapi import HTTPException
from pydantic import BaseModel, ValidationError
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from api.auth.github import token_cipher
from api.exceptions import AuthorizationError, ConflictError, NotFoundError
from api.workspaces.access import MANAGERS, WRITERS, access


class Account(BaseModel):
    id: int
    login: str
    type: str


class AppInstallation(BaseModel):
    id: int
    account: Account
    suspended_at: str | None = None


class GitHubRepo(BaseModel):
    id: int
    full_name: str
    default_branch: str
    archived: bool
    disabled: bool


class GitHub:
    def __init__(
        self, settings: AuthSettings, actor: int, token: str, login_id: UUID
    ) -> None:
        self.settings = settings
        self.actor = actor
        self.token = token
        self.login_id = login_id

    @classmethod
    async def for_user(
        cls, db: AsyncSession, uid: UUID, digest: bytes | UUID, settings: AuthSettings
    ) -> "GitHub":
        async with db.begin():
            row = (
                await db.execute(
                    select(
                        Identity.external_id, LoginSession.github_token, LoginSession.id
                    )
                    .join(LoginSession, LoginSession.user_id == Identity.user_id)
                    .where(
                        Identity.provider == "github",
                        Identity.user_id == uid,
                        (
                            LoginSession.id == digest
                            if isinstance(digest, UUID)
                            else LoginSession.token_digest == digest
                        ),
                        LoginSession.revoked_at.is_(None),
                        LoginSession.expires_at > func.now(),
                    )
                )
            ).one_or_none()
        if not row or not row.github_token:
            raise HTTPException(status_code=401)
        try:
            raw = token_cipher(settings).decrypt(row.github_token).decode()
        except InvalidToken as exc:
            raise HTTPException(status_code=401) from exc
        actor, _, token = raw.partition(":")
        if actor != row.external_id or not token:
            raise AuthorizationError()
        return cls(settings, int(actor), token, row.id)

    @asynccontextmanager
    async def client(
        self, token: str | None = None
    ) -> AsyncIterator[httpx.AsyncClient]:
        try:
            async with httpx.AsyncClient(
                base_url="https://api.github.com",
                timeout=8,
                follow_redirects=False,
                headers={
                    "Authorization": f"Bearer {token or self.token}",
                    "Accept": "application/vnd.github+json",
                },
            ) as client:
                yield client
        except httpx.HTTPStatusError as exc:
            code = exc.response.status_code
            if code == 401 and token is None:
                raise HTTPException(status_code=401) from exc
            if code == 429 or (
                code == 403 and exc.response.headers.get("x-ratelimit-remaining") == "0"
            ):
                raise HTTPException(status_code=429) from exc
            if code in (403, 404, 422):
                raise AuthorizationError() from exc
            raise HTTPException(status_code=502) from exc
        except (httpx.HTTPError, ValidationError, ValueError, KeyError) as exc:
            raise HTTPException(status_code=502) from exc

    async def pages(self, path: str, key: str) -> AsyncIterator[dict[str, Any]]:
        async with self.client() as client:
            page = 1
            while True:
                response = await client.get(
                    path, params={"page": page, "per_page": 100}
                )
                response.raise_for_status()
                for item in response.json()[key]:
                    yield item
                if "next" not in response.links:
                    break
                page += 1

    async def installations(self) -> list[AppInstallation]:
        return [
            AppInstallation.model_validate(i)
            async for i in self.pages("/user/installations", "installations")
            if i.get("account") and not i.get("suspended_at")
        ]

    async def authorize_link(self, iid: int) -> str:
        for app in await self.installations():
            if app.id != iid:
                continue
            account = app.account
            if account.type == "User" and account.id == self.actor:
                return account.login
            if account.type == "Organization":
                async with self.client() as client:
                    response = await client.get(
                        f"/user/memberships/orgs/{account.login}"
                    )
                    response.raise_for_status()
                    role = response.json()
                    if (
                        role["state"] == "active"
                        and role["role"] == "admin"
                        and role["organization"]["id"] == account.id
                    ):
                        return account.login
        raise AuthorizationError()

    async def repositories(self, iid: int) -> dict[int, GitHubRepo]:
        # This endpoint intersects the installation grant with this user's access.
        repos: dict[int, GitHubRepo] = {}
        async for item in self.pages(
            f"/user/installations/{iid}/repositories", "repositories"
        ):
            repo = GitHubRepo.model_validate(item)
            if (
                not repo.disabled
                and not repo.archived
                and item.get("permissions", {}).get("pull") is True
            ):
                repos[repo.id] = repo
        return repos

    def app_jwt(self) -> str:
        return sign_app(self.settings)

    @asynccontextmanager
    async def installation_client(
        self, iid: int, repo_ids: list[int]
    ) -> AsyncIterator[httpx.AsyncClient]:
        if not repo_ids:
            raise AuthorizationError()
        signed = await run_in_threadpool(self.app_jwt)
        async with self.client(signed) as app:
            grant = await app.post(
                f"/app/installations/{iid}/access_tokens",
                json={"repository_ids": repo_ids, "permissions": {"contents": "read"}},
            )
            grant.raise_for_status()
            issued = grant.json()
            token = issued["token"]
        async with self.client(token) as client:
            try:
                # The shared app can request writes for future PRs. A queued
                # session only needs to prove it can read this selection.
                permissions = issued.get("permissions", {})
                if permissions.get("contents") != "read" or any(
                    level != "read" or scope not in {"metadata", "contents"}
                    for scope, level in permissions.items()
                ):
                    raise AuthorizationError()
                yield client
            finally:
                # Never persist the installation token or pass it into a queued job.
                revoked = await client.delete("/installation/token")
                revoked.raise_for_status()

    @asynccontextmanager
    async def authorized_repositories(
        self, iid: int, ids: list[int]
    ) -> AsyncIterator[tuple[dict[int, GitHubRepo], str]]:
        repos = await self.repositories(iid)
        if not set(ids).issubset(repos):
            raise AuthorizationError()
        async with self.installation_client(iid, ids) as client:
            response = await client.get(
                "/installation/repositories", params={"per_page": 100}
            )
            response.raise_for_status()
            allowed = response.json()
            if allowed["total_count"] != len(ids) or {
                r["id"] for r in allowed["repositories"]
            } != set(ids):
                raise AuthorizationError()
            yield repos, client.headers["Authorization"].removeprefix("Bearer ")

    async def verify_selection(self, iid: int, ids: list[int]) -> dict[int, GitHubRepo]:
        async with self.authorized_repositories(iid, ids) as (repos, _):
            return repos


async def link(
    db: AsyncSession, uid: UUID, wid: UUID, github: GitHub, iid: int
) -> None:
    async with access(db, uid, wid, MANAGERS):
        existing = await db.get(Installation, (wid, iid))
        revision = existing.revision if existing else None
    account = await github.authorize_link(iid)
    async with access(db, uid, wid, MANAGERS, write=True):
        current = await db.get(Installation, (wid, iid), populate_existing=True)
        if (current.revision if current else None) != revision:
            raise ConflictError()
        if current:
            current.active = True
            current.account = account
            current.revision += 1
        else:
            db.add(
                Installation(
                    workspace_id=wid,
                    github_id=iid,
                    account=account,
                    active=True,
                    revision=1,
                )
            )


async def sync(
    db: AsyncSession, uid: UUID, wid: UUID, github: GitHub
) -> list[dict[str, object]]:
    async with access(db, uid, wid, WRITERS):
        linked = {
            i.github_id: i.revision
            for i in (
                await db.scalars(
                    select(Installation).where(
                        Installation.workspace_id == wid, Installation.active
                    )
                )
            ).all()
        }
    if not linked:
        return []
    visible = {i.id for i in await github.installations()}
    fetched = {iid: await github.repositories(iid) for iid in linked if iid in visible}
    # Never replace another member's grant set with the current actor's results.
    result: list[dict[str, object]] = []
    async with access(db, uid, wid, WRITERS, write=True):
        for iid, repos in fetched.items():
            current = await db.get(Installation, (wid, iid), populate_existing=True)
            if not current or not current.active or current.revision != linked[iid]:
                raise ConflictError()
            values = [
                {
                    "workspace_id": wid,
                    "github_id": r.id,
                    "installation_id": iid,
                    "full_name": r.full_name,
                    "default_branch": r.default_branch,
                    "revision": current.revision,
                }
                for r in repos.values()
            ]
            for offset in range(0, len(values), 250):
                stmt = insert(Repository).values(values[offset : offset + 250])
                upsert = stmt.on_conflict_do_update(
                    index_elements=["workspace_id", "github_id"],
                    set_={
                        **{
                            key: stmt.excluded[key]
                            for key in (
                                "installation_id",
                                "full_name",
                                "default_branch",
                                "revision",
                            )
                        },
                        "updated_at": func.now(),
                    },
                ).returning(
                    Repository.id, Repository.full_name, Repository.default_branch
                )
                for row in (await db.execute(upsert)).all():
                    result.append(
                        {
                            "id": row.id,
                            "name": row.full_name,
                            "branch": row.default_branch,
                        }
                    )
    return sorted(result, key=lambda item: str(item["name"]).lower())


async def available(
    db: AsyncSession, uid: UUID, wid: UUID, client: GitHub
) -> list[dict[str, str]]:
    async with access(db, uid, wid, MANAGERS):
        pass
    return [
        {"id": str(i.id), "account": i.account.login}
        for i in await client.installations()
    ]


async def disconnect(db: AsyncSession, uid: UUID, wid: UUID, iid: int) -> None:
    from api.workspaces.sessions import cancel_pending

    async with access(db, uid, wid, MANAGERS, write=True):
        app = await db.get(Installation, (wid, iid))
        if not app:
            raise NotFoundError()
        app.active = False
        app.revision += 1
        await cancel_pending(db, wid, "Installation disconnected", installation=iid)


def sign_app(settings: AuthSettings) -> str:
    path = settings.github_private_key_path
    issuer = settings.github_client_id
    if not path or not issuer:
        raise HTTPException(status_code=503)
    now = int(time.time())
    try:
        return jwt.encode(
            {"iat": now - 60, "exp": now + 540, "iss": issuer},
            Path(path).read_bytes(),
            algorithm="RS256",
        )
    except (OSError, ValueError, jwt.PyJWTError) as exc:
        raise HTTPException(status_code=503) from exc
