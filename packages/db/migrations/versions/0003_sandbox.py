"""Durable dispatch and sandbox lifecycle."""

import sqlalchemy as sa
from alembic import op

revision = "0003_sandbox"
down_revision = "0002_workspaces"
branch_labels = None
depends_on = None


def _states(session: str, start: str) -> None:
    for table, name, values in (
        ("sessions", "session_status", session),
        ("workflow_starts", "start_status", start),
    ):
        op.drop_constraint(op.f(f"ck_{table}_{name}"), table, type_="check")
        op.create_check_constraint(name, table, f"status IN ({values})")


def upgrade() -> None:
    _states(
        "'queued','provisioning','reconciling','ready','pausing','paused','resuming','stopping','cancelled','failed','terminated'",
        "'pending','sending','started','done','blocked','cancelled'",
    )
    clock = sa.DateTime(timezone=True)
    op.add_column(
        "sessions",
        sa.Column(
            "login_id",
            sa.Uuid(),
            sa.ForeignKey("login_sessions.id", ondelete="SET NULL"),
        ),
    )
    op.add_column(
        "sessions",
        sa.Column("reserved", sa.Boolean(), nullable=False, server_default="false"),
    )
    op.add_column(
        "sessions",
        sa.Column(
            "create_attempted", sa.Boolean(), nullable=False, server_default="false"
        ),
    )
    op.add_column(
        "sessions",
        sa.Column("activity_at", clock, nullable=False, server_default=sa.func.now()),
    )
    op.add_column("sessions", sa.Column("renewed_at", clock))
    op.add_column("sessions", sa.Column("stop_outcome", sa.String()))
    op.create_unique_constraint("uq_sessions_sandbox_id", "sessions", ["sandbox_id"])
    op.add_column("session_repositories", sa.Column("checkout_path", sa.String()))
    op.add_column("session_repositories", sa.Column("head_sha", sa.String()))
    op.add_column(
        "workflow_starts",
        sa.Column("attempts", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "workflow_starts",
        sa.Column("retry_at", clock, nullable=False, server_default=sa.func.now()),
    )
    op.add_column("workflow_starts", sa.Column("first_attempt_at", clock))
    op.add_column("workflow_starts", sa.Column("run_id", sa.String()))
    op.add_column("workflow_starts", sa.Column("last_error", sa.String()))
    op.add_column("workflow_starts", sa.Column("finished_at", clock))
    op.create_index("ix_dispatch_due", "workflow_starts", ["status", "retry_at"])
    # The worker may discover work before selecting a tenant. The API cannot.
    op.execute("""CREATE POLICY dispatch ON workflow_starts USING (
        current_user = 'iter_worker' AND nullif(current_setting('iter.workspace',true),'') IS NULL)
        WITH CHECK (current_user = 'iter_worker' AND nullif(current_setting('iter.workspace',true),'') IS NULL)""")
    op.execute("""CREATE POLICY admission ON sessions FOR SELECT USING (
        current_user = 'iter_worker' AND current_setting('iter.admission',true)='on')""")


def downgrade() -> None:
    # The old constraints deliberately reject a downgrade with live runtime states.
    _states("'queued','cancelled'", "'pending','cancelled'")
    op.execute("DROP POLICY admission ON sessions")
    op.execute("DROP POLICY dispatch ON workflow_starts")
    op.drop_index("ix_dispatch_due", table_name="workflow_starts")
    for col in (
        "attempts",
        "retry_at",
        "first_attempt_at",
        "run_id",
        "last_error",
        "finished_at",
    ):
        op.drop_column("workflow_starts", col)
    op.drop_column("session_repositories", "checkout_path")
    op.drop_column("session_repositories", "head_sha")
    op.drop_constraint("uq_sessions_sandbox_id", "sessions", type_="unique")
    for col in (
        "login_id",
        "reserved",
        "create_attempted",
        "activity_at",
        "renewed_at",
        "stop_outcome",
    ):
        op.drop_column("sessions", col)
