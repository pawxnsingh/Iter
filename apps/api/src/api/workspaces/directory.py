from __future__ import annotations

import hashlib
import secrets
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Annotated, Literal
from uuid import UUID

from db.auth import Identity
from db.workspaces import (
    Installation,
    Invitation,
    Membership,
    Team,
    TeamMember,
    Workspace,
)
from pydantic import BaseModel, StringConstraints
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

if TYPE_CHECKING:
    from api.auth.service import CurrentUser
from api.exceptions import AuthorizationError, ConflictError, NotFoundError
from api.workspaces.access import MANAGERS, access, context, lock_workspace

Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)
]


class Named(BaseModel):
    name: Name


class Invite(BaseModel):
    role: Literal["member", "viewer"] = "member"


class Accept(BaseModel):
    token: Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9_-]{43}$")]


class MemberChange(BaseModel):
    role: Literal["admin", "member", "viewer", "remove"]


class TeamChange(BaseModel):
    user_id: UUID
    add: bool


async def create_workspace(
    db: AsyncSession, uid: UUID, name: str, *, personal: bool
) -> UUID:
    wid: UUID = (await db.execute(select(func.uuidv7()))).scalar_one()
    await context(db, actor=uid, workspace=wid)
    db.add(Workspace(id=wid, name=name, personal_for=uid if personal else None))
    await db.flush()
    db.add(Membership(user_id=uid, workspace_id=wid, role="owner"))
    await db.flush()
    return wid


async def directory(db: AsyncSession, user: CurrentUser) -> list[dict[str, object]]:
    async with db.begin():
        await context(db, actor=user.id)
        rows = await db.execute(
            select(Workspace, Membership.role)
            .join(Membership)
            .where(Membership.user_id == user.id)
            .order_by(Workspace.created_at)
        )
        return [
            {
                "id": w.id,
                "name": w.name,
                "personal": w.personal_for is not None,
                "role": role,
            }
            for w, role in rows
        ]


async def ensure_personal(db: AsyncSession, uid: UUID, username: str) -> None:
    # Called inside the login transaction, also for pre-workspace accounts.
    await context(db, actor=uid)
    personal = await db.scalar(
        select(Workspace.id).where(Workspace.personal_for == uid)
    )
    if personal is None:
        await create_workspace(db, uid, f"{username}’s workspace"[:80], personal=True)


async def details(db: AsyncSession, user: CurrentUser, wid: UUID) -> dict[str, object]:
    async with access(db, user.id, wid) as (workspace, role):
        members = await db.execute(
            select(Membership, Identity.username)
            .join(Identity, Membership.user_id == Identity.user_id)
            .where(Membership.workspace_id == wid, Identity.provider == "github")
            .order_by(Identity.username)
        )
        teams = (
            await db.scalars(
                select(Team).where(Team.workspace_id == wid).order_by(Team.name)
            )
        ).all()
        links = (
            await db.scalars(select(TeamMember).where(TeamMember.workspace_id == wid))
        ).all()
        installs = (
            await db.scalars(
                select(Installation).where(
                    Installation.workspace_id == wid, Installation.active
                )
            )
        ).all()
        invitations = (
            (
                await db.scalars(
                    select(Invitation).where(
                        Invitation.workspace_id == wid,
                        Invitation.expires_at > func.now(),
                    )
                )
            ).all()
            if role in MANAGERS
            else []
        )
        return {
            "id": wid,
            "name": workspace.name,
            "personal": workspace.personal_for is not None,
            "role": role,
            "members": [
                {"id": m.user_id, "role": m.role, "username": name}
                for m, name in members
            ],
            "teams": [
                {
                    "id": t.id,
                    "name": t.name,
                    "members": [l.user_id for l in links if l.team_id == t.id],
                }
                for t in teams
            ],
            "invitations": [
                {"id": i.id, "role": i.role, "expires_at": i.expires_at}
                for i in invitations
            ],
            "installations": [
                {"id": str(i.github_id), "account": i.account} for i in installs
            ],
        }


async def invite(db: AsyncSession, user: CurrentUser, wid: UUID, role: str) -> str:
    async with access(db, user.id, wid, MANAGERS, write=True) as (workspace, _):
        if workspace.personal_for is not None:
            raise AuthorizationError()
        token = secrets.token_urlsafe(32)
        db.add(
            Invitation(
                workspace_id=wid,
                created_by=user.id,
                role=role,
                token_digest=hashlib.sha256(token.encode()).digest(),
                expires_at=datetime.now(UTC) + timedelta(days=2),
            )
        )
        return token


async def accept(db: AsyncSession, user: CurrentUser, wid: UUID, token: str) -> None:
    async with db.begin():
        await context(db, actor=user.id, workspace=wid)
        workspace = await lock_workspace(db, wid)
        invitation = await db.scalar(
            select(Invitation)
            .where(
                Invitation.workspace_id == wid,
                Invitation.token_digest == hashlib.sha256(token.encode()).digest(),
                Invitation.expires_at > func.now(),
            )
            .with_for_update()
        )
        if not invitation or workspace.personal_for is not None:
            raise NotFoundError()
        issuer = await db.get(Membership, (wid, invitation.created_by))
        if not issuer or issuer.role not in MANAGERS:
            raise AuthorizationError()
        if await db.get(Membership, (wid, user.id)):
            raise ConflictError()
        db.add(Membership(workspace_id=wid, user_id=user.id, role=invitation.role))
        await db.delete(invitation)


async def change_member(
    db: AsyncSession, user: CurrentUser, wid: UUID, uid: UUID, role: str
) -> None:
    async with access(db, user.id, wid, MANAGERS, write=True) as (_, actor_role):
        target = await db.get(Membership, (wid, uid))
        if not target:
            raise NotFoundError()
        if target.role == "owner" or (
            actor_role != "owner" and "admin" in {target.role, role}
        ):
            raise AuthorizationError()
        if target.role == "admin" and role != "admin":
            await db.execute(
                delete(Invitation).where(
                    Invitation.workspace_id == wid, Invitation.created_by == uid
                )
            )
        if role == "remove" or role == "viewer":
            from api.workspaces.sessions import cancel_pending

            await cancel_pending(db, wid, "Membership changed", owner=uid)
        if role == "remove":
            await db.delete(target)
        else:
            target.role = role


async def create_team(
    db: AsyncSession, user: CurrentUser, wid: UUID, name: str
) -> None:
    async with access(db, user.id, wid, MANAGERS, write=True) as (w, _):
        if w.personal_for is not None:
            raise AuthorizationError()
        if await db.scalar(
            select(Team.id).where(Team.workspace_id == wid, Team.name == name)
        ):
            raise ConflictError()
        db.add(Team(workspace_id=wid, name=name))


async def update_team(
    db: AsyncSession, user: CurrentUser, wid: UUID, tid: UUID, change: TeamChange
) -> None:
    async with access(db, user.id, wid, MANAGERS, write=True):
        if not await db.get(Team, (wid, tid)) or not await db.get(
            Membership, (wid, change.user_id)
        ):
            raise NotFoundError()
        link = await db.get(TeamMember, (wid, tid, change.user_id))
        if link and not change.add:
            await db.delete(link)
        elif not link and change.add:
            db.add(TeamMember(workspace_id=wid, team_id=tid, user_id=change.user_id))


async def organization(
    db: AsyncSession, user: CurrentUser, body: Named
) -> dict[str, UUID]:
    async with db.begin():
        wid = await create_workspace(db, user.id, body.name, personal=False)
    return {"id": wid}


async def rename(db: AsyncSession, user: CurrentUser, wid: UUID, body: Named) -> None:
    async with access(db, user.id, wid, MANAGERS, write=True) as (workspace, _):
        workspace.name = body.name


async def revoke(
    db: AsyncSession, user: CurrentUser, wid: UUID, invitation_id: UUID
) -> None:
    async with access(db, user.id, wid, MANAGERS, write=True):
        invitation = await db.get(Invitation, (wid, invitation_id))
        if not invitation:
            raise NotFoundError()
        await db.delete(invitation)


async def delete_team(
    db: AsyncSession, user: CurrentUser, wid: UUID, tid: UUID
) -> None:
    async with access(db, user.id, wid, MANAGERS, write=True):
        group = await db.get(Team, (wid, tid))
        if not group:
            raise NotFoundError()
        await db.delete(group)
