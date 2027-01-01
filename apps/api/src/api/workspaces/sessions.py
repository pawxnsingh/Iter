from collections import defaultdict
from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from db.workspaces import (
    AgentSession,
    Installation,
    Repository,
    SessionEvent,
    SessionRepository,
    WorkflowStart,
)
from pydantic import BaseModel, Field, StringConstraints, field_validator
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from api.exceptions import AuthorizationError, ConflictError, NotFoundError
from api.runtime.state import TERMINAL, stop, transition
from api.workspaces.access import WRITERS, access
from api.workspaces.github import GitHub


class CreateSession(BaseModel):
    request_id: UUID
    title: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)
    ]
    repositories: list[UUID] = Field(min_length=1, max_length=20)

    @field_validator("repositories")
    @classmethod
    def unique(cls, ids: list[UUID]) -> list[UUID]:
        if len(set(ids)) != len(ids):
            raise ValueError("Select each repository only once")
        return ids


async def previous(
    db: AsyncSession, wid: UUID, uid: UUID, body: CreateSession
) -> UUID | None:
    item = await db.scalar(
        select(AgentSession).where(
            AgentSession.workspace_id == wid,
            AgentSession.owner_id == uid,
            AgentSession.request_id == body.request_id,
        )
    )
    if not item:
        return None
    existing = await db.scalars(
        select(SessionRepository.repository_id).where(
            SessionRepository.workspace_id == wid,
            SessionRepository.session_id == item.id,
        )
    )
    if item.title != body.title or set(existing) != set(body.repositories):
        raise ConflictError()
    return item.id


async def selection(
    db: AsyncSession, wid: UUID, ids: list[UUID]
) -> dict[UUID, tuple[int, int, int]]:
    rows = await db.execute(
        select(
            Repository.id,
            Repository.installation_id,
            Repository.github_id,
            Repository.revision,
        )
        .join(Installation)
        .where(
            Repository.workspace_id == wid,
            Repository.id.in_(ids),
            Installation.active,
            Installation.revision == Repository.revision,
        )
    )
    selected = {r.id: (r.installation_id, r.github_id, r.revision) for r in rows}
    if len(selected) != len(ids):
        raise AuthorizationError()
    return selected


async def create(
    db: AsyncSession, uid: UUID, wid: UUID, github: GitHub, body: CreateSession
) -> UUID:
    async with access(db, uid, wid, WRITERS):
        existing = await previous(db, wid, uid, body)
        if existing:
            return existing
        chosen = await selection(db, wid, body.repositories)

    # No locks or open transaction while checking GitHub.
    grouped: dict[int, list[int]] = defaultdict(list)
    for iid, rid, _ in chosen.values():
        grouped[iid].append(rid)
    branches: dict[int, str] = {}
    for iid, repos in grouped.items():
        verified = await github.verify_selection(iid, repos)
        branches.update({rid: verified[rid].default_branch for rid in repos})

    async with access(db, uid, wid, WRITERS, write=True):
        # Re-read authorization and installation generations after external I/O.
        existing = await previous(db, wid, uid, body)
        if existing:
            return existing
        if chosen != await selection(db, wid, body.repositories):
            raise ConflictError()
        item = AgentSession(
            workspace_id=wid,
            owner_id=uid,
            login_id=github.login_id,
            title=body.title,
            request_id=body.request_id,
            status="queued",
        )
        db.add(item)
        await db.flush()
        for key, (iid, rid, _) in chosen.items():
            db.add(
                SessionRepository(
                    workspace_id=wid,
                    session_id=item.id,
                    repository_id=key,
                    github_id=rid,
                    installation_id=iid,
                    branch=branches[rid],
                )
            )
        db.add(
            SessionEvent(
                workspace_id=wid,
                session_id=item.id,
                sequence=1,
                status="queued",
                reason="Session created",
            )
        )
        db.add(
            WorkflowStart(
                workspace_id=wid, kind="provision", target_id=item.id, status="pending"
            )
        )
        return item.id


def summary(item: AgentSession) -> dict[str, object]:
    return {
        "id": item.id,
        "title": item.title,
        "status": item.status,
        "created_at": item.created_at,
        "sandbox_id": item.sandbox_id,
    }


async def listing(db: AsyncSession, wid: UUID, uid: UUID) -> list[dict[str, object]]:
    async with access(db, uid, wid):
        rows = await db.scalars(
            select(AgentSession)
            .where(AgentSession.workspace_id == wid, AgentSession.owner_id == uid)
            .order_by(AgentSession.created_at.desc())
        )
        return [summary(item) for item in rows]


async def owned(db: AsyncSession, wid: UUID, uid: UUID, sid: UUID) -> AgentSession:
    item = await db.get(AgentSession, (wid, sid))
    if not item or item.owner_id != uid:
        raise NotFoundError()
    return item


async def detail(
    db: AsyncSession, wid: UUID, uid: UUID, sid: UUID
) -> dict[str, object]:
    async with access(db, uid, wid):
        item = await owned(db, wid, uid, sid)
        events = await db.scalars(
            select(SessionEvent)
            .where(SessionEvent.workspace_id == wid, SessionEvent.session_id == sid)
            .order_by(SessionEvent.sequence)
        )
        checkouts = (
            await db.scalars(
                select(SessionRepository).where(
                    SessionRepository.workspace_id == wid,
                    SessionRepository.session_id == sid,
                )
            )
        ).all()
        start = await db.scalar(
            select(WorkflowStart).where(
                WorkflowStart.workspace_id == wid,
                WorkflowStart.target_id == sid,
                WorkflowStart.kind == "provision",
            )
        )
        return dict(
            **summary(item),
            repositories=[r.repository_id for r in checkouts],
            checkouts=[
                {
                    "id": r.repository_id,
                    "path": r.checkout_path,
                    "branch": r.branch,
                    "head": r.head_sha,
                }
                for r in checkouts
            ],
            dispatch={
                "status": start.status,
                "attempts": start.attempts,
                "message": start.last_error,
            }
            if start
            else None,
            history=[
                {"status": e.status, "reason": e.reason, "at": e.created_at}
                for e in events
            ],
        )


async def cancel_pending(
    db: AsyncSession,
    wid: UUID,
    reason: str,
    *,
    owner: UUID | None = None,
    installation: int | None = None,
    removed_repos: set[int] | None = None,
    sid: UUID | None = None,
) -> None:
    """Cancel queued work immediately and fence any live or uncertain guest."""
    query = select(AgentSession).where(
        AgentSession.workspace_id == wid, AgentSession.status.not_in(TERMINAL)
    )
    if owner is not None:
        query = query.where(AgentSession.owner_id == owner)
    if installation is not None:
        affected = select(SessionRepository.session_id).where(
            SessionRepository.workspace_id == wid,
            SessionRepository.installation_id == installation,
        )
        if removed_repos:
            affected = affected.where(SessionRepository.github_id.in_(removed_repos))
        query = query.where(AgentSession.id.in_(affected))
    if sid is not None:
        query = query.where(AgentSession.id == sid)
    items = (await db.scalars(query.with_for_update())).all()
    if not items:
        return
    for item in items:
        outcome = (
            "terminated"
            if sid and item.status in {"ready", "paused", "pausing", "resuming"}
            else "cancelled"
        )
        await stop(db, item, reason, outcome)
    await db.execute(
        update(WorkflowStart)
        .where(
            WorkflowStart.workspace_id == wid,
            WorkflowStart.kind == "provision",
            WorkflowStart.target_id.in_([i.id for i in items if i.status in TERMINAL]),
            WorkflowStart.status.in_(["pending", "sending", "blocked"]),
        )
        .values(status="cancelled", finished_at=datetime.now(UTC))
    )


async def cancel(db: AsyncSession, wid: UUID, uid: UUID, sid: UUID) -> None:
    async with access(db, uid, wid, write=True):
        await owned(db, wid, uid, sid)
        await cancel_pending(db, wid, "Cancelled by owner", owner=uid, sid=sid)


async def pause(db: AsyncSession, wid: UUID, uid: UUID, sid: UUID) -> None:
    async with access(db, uid, wid, WRITERS, write=True):
        item = await owned(db, wid, uid, sid)
        if item.status in {"pausing", "paused"}:
            return
        if item.status != "ready":
            raise ConflictError()
        await transition(db, item, "pausing", "Pause requested")


async def resume(
    db: AsyncSession, wid: UUID, uid: UUID, sid: UUID, client: GitHub
) -> None:
    async with access(db, uid, wid, WRITERS, write=True):
        item = await owned(db, wid, uid, sid)
        if item.status in {"resuming", "ready"}:
            return
        if item.status != "paused":
            raise ConflictError()
        item.login_id = client.login_id
        await transition(db, item, "resuming", "Checking access before resume")
