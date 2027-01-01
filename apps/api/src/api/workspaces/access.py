from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from uuid import UUID

from db.workspaces import Membership, Workspace
from fastapi import HTTPException
from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from api.exceptions import AuthorizationError, NotFoundError

MANAGERS = frozenset({"owner", "admin"})
WRITERS = MANAGERS | {"member"}
MEMBERS = WRITERS | {"viewer"}


async def context(
    db: AsyncSession, *, actor: UUID | None = None, workspace: UUID | None = None
) -> None:
    # Refuse to silently run tenant operations with the old Compose superuser.
    if not await db.scalar(
        text("SELECT row_security_active('public.workspaces'::regclass)")
    ):
        raise HTTPException(status_code=503)
    await db.execute(
        select(
            func.set_config("iter.actor", str(actor or ""), True),
            func.set_config("iter.workspace", str(workspace or ""), True),
        )
    )


async def lock_workspace(db: AsyncSession, wid: UUID) -> Workspace:
    workspace = await db.get(Workspace, wid, with_for_update=True)
    if workspace is None:
        raise NotFoundError()
    return workspace


@asynccontextmanager
async def access(
    db: AsyncSession,
    actor: UUID,
    wid: UUID,
    roles: frozenset[str] = MEMBERS,
    *,
    write: bool = False,
) -> AsyncIterator[tuple[Workspace, str]]:
    async with db.begin():
        # Prove membership under the actor policy before selecting a tenant.
        await context(db, actor=actor)
        member = await db.get(Membership, (wid, actor), populate_existing=True)
        if member is None:
            raise NotFoundError()
        if member.role not in roles:
            raise AuthorizationError()
        await db.execute(select(func.set_config("iter.workspace", str(wid), True)))
        workspace = await db.get(
            Workspace, wid, with_for_update=write, populate_existing=True
        )
        if write:
            # A manager may have revoked access while this writer waited.
            member = await db.get(Membership, (wid, actor), populate_existing=True)
        if workspace is None or member is None:
            raise NotFoundError()
        if member.role not in roles:
            raise AuthorizationError()
        yield workspace, member.role
