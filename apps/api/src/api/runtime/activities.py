"""Advance one recoverable step per activity. Provider I/O never holds a DB lock."""

import asyncio
import logging
from collections import defaultdict
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import UTC, datetime, timedelta
from uuid import UUID

import httpx
from config import AuthSettings
from db.workspaces import (
    AgentSession,
    Installation,
    Membership,
    SessionRepository,
    WebhookDelivery,
    WorkflowStart,
)
from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from temporalio import activity
from temporalio.exceptions import ApplicationError

from api.exceptions import AuthorizationError
from api.runtime.dispatch import Factory, Journal
from api.runtime.provider import Rejected, SandboxProvider
from api.runtime.state import TERMINAL, stop, transition
from api.workspaces.access import WRITERS, context, lock_workspace
from api.workspaces.github import GitHub, sign_app
from api.workspaces.sessions import cancel_pending

log = logging.getLogger(__name__)


@asynccontextmanager
async def locked(
    factory: Factory, wid: UUID, sid: UUID
) -> AsyncIterator[tuple[AsyncSession, AgentSession]]:
    async with factory.begin() as db:
        await context(db, workspace=wid)
        await lock_workspace(db, wid)
        item = await db.get(AgentSession, (wid, sid), with_for_update=True)
        if not item:
            raise RuntimeError("Session missing")
        yield db, item


async def reserve(db: AsyncSession, item: AgentSession) -> bool:
    if item.reserved:
        return True
    # Workspace lock is already held. Serialize this user's reservations across tenants.
    await db.execute(
        select(func.pg_advisory_xact_lock(func.hashtextextended(str(item.owner_id), 0)))
    )
    await db.execute(select(func.set_config("iter.admission", "on", True)))
    users, org = (
        await db.execute(
            select(
                func.count().filter(AgentSession.owner_id == item.owner_id),
                func.count().filter(AgentSession.workspace_id == item.workspace_id),
            ).where(AgentSession.reserved)
        )
    ).one()
    await db.execute(select(func.set_config("iter.admission", "", True)))
    if users >= 3 or org >= 10:
        return False
    item.reserved = True
    return True


class Activities:
    def __init__(
        self,
        db: Factory,
        provider: SandboxProvider,
        auth: AuthSettings,
        journal: Journal,
        idle: int,
    ) -> None:
        self.db = db
        self.provider = provider
        self.auth = auth
        self.journal = journal
        self.idle = timedelta(seconds=idle)

    @activity.defn(name="iter.step")
    async def step(self, key: str) -> int:
        try:
            return await self.advance(key)
        except Exception as exc:  # noqa: BLE001 - sanitize all provider failures
            # Provider exceptions may contain HTTP requests or git diagnostics.
            log.warning("Activity retry (%s)", type(exc).__name__)
            raise ApplicationError(
                "Lifecycle step unavailable", type=type(exc).__name__
            ) from None

    async def advance(self, key: str) -> int:
        wid, oid = map(UUID, key.split("/"))
        info = activity.info()
        if info.workflow_id != f"iter/{key}":
            raise ValueError("Wrong workflow")
        async with self.db.begin() as db:
            await context(db, workspace=wid)
            row = await db.get(WorkflowStart, (wid, oid), with_for_update=True)
            if not row or row.status not in {"sending", "started"}:
                return -1
            row.status = "started"
            run_id = row.run_id or info.workflow_run_id
            if not run_id:
                raise ValueError("Missing run ID")
            row.run_id = run_id
            row.last_error = None
            target = row.target_id
            kind = row.kind
        await asyncio.to_thread(self.journal.record, key, "accepted", run_id)
        if kind == "provision":
            delay = await self.lifecycle(wid, target, str(oid))
            if delay >= 0:
                return delay
        elif kind == "github_reconcile":
            await self.reconcile(wid, target)
        else:
            raise ValueError("Unknown operation")
        await asyncio.to_thread(self.journal.record, key, "completed", str(target))
        async with self.db.begin() as db:
            await context(db, workspace=wid)
            receipt = await db.get(WorkflowStart, (wid, oid), with_for_update=True)
            if receipt and receipt.status == "started":
                receipt.status = "done"
                receipt.finished_at = datetime.now(UTC)
        return -1

    async def reconcile(self, wid: UUID, delivery: UUID) -> None:
        async with self.db.begin() as db:
            await context(db, workspace=wid)
            event = await db.get(WebhookDelivery, delivery)
            if not event:
                raise ValueError("Missing delivery")
            iid = event.installation_id
            linked = await db.get(Installation, (wid, iid))
            if not linked or not linked.active:
                return
            revision = linked.revision
        jwt = await asyncio.to_thread(sign_app, self.auth)
        async with httpx.AsyncClient(timeout=10) as client:
            reply = await client.get(
                f"https://api.github.com/app/installations/{iid}",
                headers={"Authorization": f"Bearer {jwt}"},
            )
            if reply.status_code != 404:
                reply.raise_for_status()
                details = reply.json()
                if not details.get("suspended_at") and details["permissions"].get(
                    "contents"
                ) in {"read", "write"}:
                    return
        async with self.db.begin() as db:
            await context(db, workspace=wid)
            await lock_workspace(db, wid)
            current = await db.get(Installation, (wid, iid))
            if current and current.active and current.revision == revision:
                current.active = False
                current.revision += 1
                await cancel_pending(
                    db, wid, "Installation unavailable", installation=iid
                )

    async def grants(
        self, item: AgentSession
    ) -> tuple[GitHub, list[SessionRepository]]:
        if not item.login_id:
            raise AuthorizationError()
        async with self.db() as db:
            github = await GitHub.for_user(db, item.owner_id, item.login_id, self.auth)
            async with db.begin():
                await context(db, workspace=item.workspace_id)
                repos = list(
                    await db.scalars(
                        select(SessionRepository)
                        .where(
                            SessionRepository.workspace_id == item.workspace_id,
                            SessionRepository.session_id == item.id,
                        )
                        .order_by(SessionRepository.repository_id)
                    )
                )
                for repo in repos:
                    install = await db.get(
                        Installation, (item.workspace_id, repo.installation_id)
                    )
                    if not install or not install.active:
                        raise AuthorizationError()
        if not repos:
            raise AuthorizationError()
        return github, repos

    async def verify(self, github: GitHub, repos: list[SessionRepository]) -> None:
        grouped: dict[int, list[int]] = defaultdict(list)
        for repo in repos:
            grouped[repo.installation_id].append(repo.github_id)
        for iid, ids in grouped.items():
            await github.verify_selection(iid, ids)

    async def lifecycle(self, wid: UUID, sid: UUID, operation: str) -> int:
        now = datetime.now(UTC)
        async with locked(self.db, wid, sid) as (db, item):
            if item.status in TERMINAL:
                return -1
            member = await db.get(Membership, (wid, item.owner_id))
            if not member or member.role not in WRITERS:
                await stop(db, item, "Workspace access revoked")
                if item.status in TERMINAL:
                    return -1
            if item.status == "paused":
                return 20
            if item.status == "ready":
                if now - item.activity_at >= self.idle:
                    await transition(db, item, "pausing", "Idle time reached")
                elif item.renewed_at and now - item.renewed_at < timedelta(minutes=5):
                    return 5
            if item.status in {"queued", "resuming"}:
                if not await reserve(db, item):
                    if now - item.updated_at > timedelta(minutes=10):
                        await transition(
                            db,
                            item,
                            "failed" if item.status == "queued" else "paused",
                            "Capacity wait expired",
                        )
                    return 10
                if item.status == "queued":
                    await transition(db, item, "provisioning", "Capacity reserved")
            vm = item.sandbox_id
            phase = item.status

        if not vm and item.create_attempted:
            # Never infer non-creation from a lost reply or an empty listing.
            found = await self.provider.find(operation)
            async with locked(self.db, wid, sid) as (db, current):
                if found:
                    current.sandbox_id = found
                    if current.status == "reconciling":
                        await transition(
                            db, current, "provisioning", "Recovered existing sandbox"
                        )
                    return 0
                if current.status == "provisioning":
                    await transition(
                        db,
                        current,
                        "reconciling",
                        "Checking uncertain sandbox creation",
                    )
            return 30

        if vm and phase == "stopping":
            state = await self.provider.state(vm, operation)
            if state != "missing":
                await self.provider.terminate(vm)
                if await self.provider.state(vm, operation) != "missing":
                    return 5
            async with locked(self.db, wid, sid) as (db, current):
                await transition(
                    db,
                    current,
                    current.stop_outcome or "cancelled",
                    "Sandbox terminated",
                )
            return -1

        try:
            if vm:
                state = await self.provider.state(vm, operation)
                if state == "missing":
                    async with locked(self.db, wid, sid) as (db, current):
                        await transition(
                            db, current, "failed", "Sandbox no longer exists"
                        )
                    return -1
                if state == "unsafe":
                    raise Rejected()
                if phase == "pausing" or (phase == "ready" and state == "paused"):
                    if state != "paused":
                        await self.provider.pause(vm)
                        if await self.provider.state(vm, operation) != "paused":
                            return 5
                    async with locked(self.db, wid, sid) as (db, current):
                        if current.status == phase:
                            await transition(
                                db, current, "paused", "Provider confirmed pause"
                            )
                    return 0
                if phase == "ready":
                    # A stale user grant cannot authorize a new lease. Preserve the
                    # checkout until the owner signs in again and requests resume.
                    try:
                        github, repos = await self.grants(item)
                        await self.verify(github, repos)
                    except (HTTPException, AuthorizationError) as exc:
                        if isinstance(exc, HTTPException) and exc.status_code not in (
                            401,
                            403,
                        ):
                            raise
                        async with locked(self.db, wid, sid) as (db, current):
                            if current.status == phase:
                                await transition(
                                    db,
                                    current,
                                    "pausing",
                                    "GitHub authorization required",
                                )
                        return 0
                    async with locked(self.db, wid, sid) as (_, current):
                        if current.status != phase:
                            return 0
                    await self.provider.renew(vm)
                    async with locked(self.db, wid, sid) as (_, current):
                        current.renewed_at = now
                    return 5
            github, repos = await self.grants(item)
            if not vm:
                await self.verify(github, repos)
                async with locked(self.db, wid, sid) as (_, current):
                    if current.status != phase or current.create_attempted:
                        return 0
                    current.create_attempted = True
                try:
                    created = await self.provider.create(operation)
                except Rejected:
                    async with locked(self.db, wid, sid) as (db, current):
                        current.create_attempted = False
                        await transition(
                            db, current, "failed", "Provider rejected sandbox creation"
                        )
                    return -1
                except Exception:  # noqa: BLE001 - unknown creation result
                    return 1
                async with locked(self.db, wid, sid) as (_, current):
                    current.sandbox_id = created
                return 0

            if phase == "resuming":
                await self.verify(github, repos)
                async with locked(self.db, wid, sid) as (_, current):
                    if current.status != phase:
                        return 0
                await self.provider.resume(vm)
            else:
                for repo in repos:
                    if repo.checkout_path:
                        continue
                    if state != "running":
                        raise Rejected()
                    path = f"/home/user/iter/{repo.github_id}"
                    async with github.authorized_repositories(
                        repo.installation_id, [repo.github_id]
                    ) as (allowed, token):
                        async with locked(self.db, wid, sid) as (_, current):
                            if current.status != phase:
                                return 0
                        head = await self.provider.checkout(
                            vm,
                            path,
                            allowed[repo.github_id].full_name,
                            repo.branch,
                            token,
                        )
                    async with locked(self.db, wid, sid) as (db, current):
                        if current.status == phase:
                            saved = await db.get(
                                SessionRepository, (wid, sid, repo.repository_id)
                            )
                            if saved:
                                saved.checkout_path = path
                                saved.head_sha = head
                    return 0
                await self.verify(github, repos)
            if await self.provider.state(vm, operation) != "running":
                raise Rejected()
            async with locked(self.db, wid, sid) as (db, current):
                if current.status == phase:
                    current.activity_at = current.renewed_at = datetime.now(UTC)
                    await transition(
                        db,
                        current,
                        "ready",
                        "Sandbox resumed"
                        if phase == "resuming"
                        else "Repositories checked out",
                    )
            return 5
        except Exception as exc:
            # A lost pause/renew response must be reconciled, never inferred.
            if phase in {"ready", "pausing"} and not isinstance(exc, Rejected):
                raise
            if (
                not isinstance(exc, (AuthorizationError, Rejected))
                and activity.info().attempt < 3
            ):
                raise
            denied = isinstance(exc, AuthorizationError) or (
                isinstance(exc, HTTPException) and exc.status_code in (401, 403)
            )
            async with locked(self.db, wid, sid) as (db, current):
                if current.status != phase:
                    return 0
                if phase == "resuming" and denied:
                    await transition(
                        db, current, "paused", "Reauthorize GitHub to resume"
                    )
                else:
                    await stop(
                        db,
                        current,
                        "Repository access denied"
                        if denied
                        else "Sandbox setup failed",
                        "failed",
                    )
            return 0
