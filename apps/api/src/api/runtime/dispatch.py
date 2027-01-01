"""Claim after commit. Never keep a database lock during a Temporal RPC."""

import asyncio
import logging
import os
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path
from tempfile import NamedTemporaryFile
from uuid import UUID

from db.workspaces import WorkflowStart
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
from temporalio.client import Client, WorkflowExecutionStatus
from temporalio.common import WorkflowIDConflictPolicy, WorkflowIDReusePolicy
from temporalio.exceptions import WorkflowAlreadyStartedError
from temporalio.service import RPCError, RPCStatusCode

from api.runtime.workflow import SessionLifecycle

log = logging.getLogger(__name__)
Factory = async_sessionmaker[AsyncSession]
RPC_TIMEOUT = timedelta(seconds=8)


@dataclass(frozen=True)
class Intent:
    wid: UUID
    oid: UUID
    attempt: int
    first: datetime
    kind: str
    target: UUID

    @property
    def key(self) -> str:
        return f"{self.wid}/{self.oid}"

    @property
    def workflow_id(self) -> str:
        return f"iter/{self.key}"

    @property
    def fingerprint(self) -> str:
        return f"{self.kind}:{self.target}"


class Journal:
    """Local control storage. Use one persistent shared volume for all workers."""

    def __init__(self, root: Path) -> None:
        self.root = root.resolve()
        self.root.mkdir(mode=0o700, parents=True, exist_ok=True)

    def has_receipt(self, key: str) -> bool:
        prefix = key.replace("/", "-")
        return any(
            (self.root / f"{prefix}.{phase}").exists()
            for phase in ("accepted", "completed")
        )

    def record(self, key: str, phase: str, value: str) -> bool:
        name = self.root / (key.replace("/", "-") + "." + phase)
        if name.exists():
            if name.read_text() != value:
                raise ValueError("Inconsistent dispatch evidence")
            return False
        # Publish a complete file atomically even if the first activity races the RPC.
        with NamedTemporaryFile(mode="w", dir=self.root) as file:
            file.write(value)
            file.flush()
            os.fsync(file.fileno())
            try:
                os.link(file.name, name)
            except FileExistsError:
                if name.read_text() != value:
                    raise ValueError("Inconsistent dispatch evidence") from None
                return False
        fd = os.open(self.root, os.O_RDONLY)
        try:
            os.fsync(fd)
        finally:
            os.close(fd)
        return True


class Dispatcher:
    def __init__(
        self, db: Factory, client: Client, queue: str, journal: Journal
    ) -> None:
        self.db = db
        self.client = client
        self.queue = queue
        self.journal = journal

    async def claim(self) -> Intent | None:
        async with self.db.begin() as db:
            row = await db.scalar(
                select(WorkflowStart)
                .where(
                    WorkflowStart.status.in_(["pending", "sending"]),
                    WorkflowStart.retry_at <= func.now(),
                )
                .order_by(WorkflowStart.retry_at, WorkflowStart.created_at)
                .limit(1)
                .with_for_update(skip_locked=True)
            )
            if not row:
                return None
            now = datetime.now(UTC)
            row.status = "sending"
            row.attempts += 1
            row.first_attempt_at = row.first_attempt_at or now
            row.retry_at = now + timedelta(seconds=45)
            return Intent(
                row.workspace_id,
                row.id,
                row.attempts,
                row.first_attempt_at,
                row.kind,
                row.target_id,
            )

    async def finish(
        self,
        job: Intent,
        status: str,
        reason: str | None = None,
        run_id: str | None = None,
    ) -> None:
        async with self.db.begin() as db:
            await db.execute(
                update(WorkflowStart)
                .where(
                    WorkflowStart.workspace_id == job.wid,
                    WorkflowStart.id == job.oid,
                    WorkflowStart.attempts == job.attempt,
                    WorkflowStart.status == "sending",
                )
                .values(
                    status=status,
                    last_error=reason,
                    run_id=run_id,
                    retry_at=datetime.now(UTC)
                    + timedelta(seconds=min(60, 2 ** min(6, job.attempt))),
                )
            )

    async def send(self, job: Intent) -> None:
        first = await asyncio.to_thread(
            self.journal.record, job.key, "intent", job.fingerprint
        )
        run_id = None
        receipt = await asyncio.to_thread(self.journal.has_receipt, job.key)
        if not first or job.attempt > 1 or receipt:
            try:
                desc = await self.client.get_workflow_handle(job.workflow_id).describe(
                    rpc_timeout=RPC_TIMEOUT
                )
            except RPCError as exc:
                if exc.status != RPCStatusCode.NOT_FOUND:
                    raise
                # A restored DB or an expired history is not proof that nothing happened.
                if (
                    receipt
                    or first != (job.attempt == 1)
                    or datetime.now(UTC) - job.first > timedelta(hours=1)
                ):
                    await self.finish(
                        job,
                        "blocked",
                        "Start outcome unknown. Inspect before retrying.",
                    )
                    return
            else:
                if (
                    desc.status != WorkflowExecutionStatus.RUNNING
                    or (await desc.memo()).get("operation") != job.fingerprint
                ):
                    await self.finish(
                        job,
                        "blocked",
                        "Workflow and ledger disagree. Inspect before retrying.",
                    )
                    return
                run_id = desc.run_id
        if run_id is None:
            await asyncio.to_thread(
                self.journal.record, job.key, f"attempt-{job.attempt}", job.fingerprint
            )
            handle = await self.client.start_workflow(
                SessionLifecycle.run,
                job.key,
                id=job.workflow_id,
                task_queue=self.queue,
                id_reuse_policy=WorkflowIDReusePolicy.REJECT_DUPLICATE,
                id_conflict_policy=WorkflowIDConflictPolicy.FAIL,
                memo={"operation": job.fingerprint},
                rpc_timeout=RPC_TIMEOUT,
            )
            run_id = handle.first_execution_run_id
        if not run_id:
            raise RuntimeError("Missing workflow receipt")
        await asyncio.to_thread(self.journal.record, job.key, "accepted", run_id)
        await self.finish(job, "started", run_id=run_id)

    async def run(self) -> None:
        while True:
            try:
                job = await self.claim()
                if job is None:
                    await asyncio.sleep(1)
                    continue
                try:
                    await self.send(job)
                except (RPCError, WorkflowAlreadyStartedError, TimeoutError, OSError):
                    await self.finish(
                        job, "sending", "Waiting for Temporal confirmation"
                    )
                except ValueError:
                    await self.finish(
                        job, "blocked", "Dispatch evidence requires inspection"
                    )
            except Exception as exc:  # noqa: BLE001 - keep the dispatcher alive during outages
                log.error("Dispatch unavailable (%s)", type(exc).__name__)
                await asyncio.sleep(3)
