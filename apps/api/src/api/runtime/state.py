"""All writers hold the workspace lock while appending lifecycle events."""

from db.workspaces import AgentSession, SessionEvent
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

TERMINAL = frozenset({"failed", "cancelled", "terminated"})
TRANSITIONS = {
    "queued": {"provisioning", "failed", "cancelled"},
    "provisioning": {"ready", "reconciling", "stopping", "failed"},
    "reconciling": {"provisioning", "stopping"},
    "ready": {"pausing", "paused", "stopping", "failed"},
    "pausing": {"paused", "stopping", "failed"},
    "paused": {"resuming", "stopping", "failed"},
    "resuming": {"ready", "paused", "stopping", "failed"},
    "stopping": TERMINAL,
}


async def transition(
    db: AsyncSession, item: AgentSession, status: str, reason: str
) -> None:
    if status == item.status:
        return
    if status not in TRANSITIONS.get(item.status, set()):
        raise ValueError(f"Invalid session transition {item.status} -> {status}")
    last = await db.scalar(
        select(func.max(SessionEvent.sequence)).where(
            SessionEvent.workspace_id == item.workspace_id,
            SessionEvent.session_id == item.id,
        )
    )
    if status in TERMINAL or status == "paused":
        item.reserved = False
    item.status = status
    db.add(
        SessionEvent(
            workspace_id=item.workspace_id,
            session_id=item.id,
            sequence=(last or 0) + 1,
            status=status,
            reason=reason,
        )
    )


async def stop(
    db: AsyncSession, item: AgentSession, reason: str, outcome: str = "cancelled"
) -> None:
    if item.status in TERMINAL or item.status == "stopping":
        return
    if not item.create_attempted and not item.sandbox_id:
        await transition(db, item, outcome, reason)
    else:
        item.stop_outcome = outcome
        await transition(db, item, "stopping", reason)
