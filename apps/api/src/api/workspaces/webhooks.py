from uuid import UUID

from db.workspaces import Installation, WebhookDelivery, WorkflowStart
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from api.workspaces.access import context, lock_workspace
from api.workspaces.sessions import cancel_pending


class GitHubRef(BaseModel):
    id: int = Field(gt=0, le=2**63 - 1)


class Event(BaseModel):
    action: str = Field(max_length=80)
    installation: GitHubRef
    repositories_removed: list[GitHubRef] = Field(default_factory=list)


async def receive(db: AsyncSession, delivery: UUID, event: str, data: Event) -> None:
    iid = data.installation.id
    async with db.begin():
        receipt = (
            insert(WebhookDelivery)
            .values(id=delivery, installation_id=iid, event=event, action=data.action)
            .on_conflict_do_nothing()
            .returning(WebhookDelivery.id)
        )
        if await db.scalar(receipt) is None:
            return
        await context(db)
        await db.execute(select(func.set_config("iter.installation", str(iid), True)))
        workspaces = (
            await db.scalars(
                select(Installation.workspace_id)
                .where(Installation.github_id == iid)
                .order_by(Installation.workspace_id)
            )
        ).all()
        await db.execute(select(func.set_config("iter.installation", "", True)))
        for wid in workspaces:
            await context(db, workspace=wid)
            await lock_workspace(db, wid)
            linked = await db.get(Installation, (wid, iid))
            if not linked or not linked.active:
                continue
            linked.revision += 1
            # A webhook can revoke access. Only a new verified link can restore it.
            if data.action in {"deleted", "suspend"}:
                linked.active = False
            if data.action in {
                "deleted",
                "suspend",
                "removed",
                "new_permissions_accepted",
            }:
                await cancel_pending(
                    db,
                    wid,
                    "Installation access changed",
                    installation=iid,
                    removed_repos={r.id for r in data.repositories_removed}
                    if data.action == "removed"
                    else None,
                )
            db.add(
                WorkflowStart(
                    workspace_id=wid,
                    kind="github_reconcile",
                    target_id=delivery,
                    status="pending",
                )
            )
