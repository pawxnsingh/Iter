from datetime import datetime
from uuid import UUID

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from db.base import Base
from db.mixins import TimestampMixin


class Workspace(TimestampMixin, Base):
    __tablename__ = "workspaces"
    id: Mapped[UUID] = mapped_column(primary_key=True, server_default=func.uuidv7())
    name: Mapped[str] = mapped_column(String(80))
    personal_for: Mapped[UUID | None] = mapped_column(
        ForeignKey("users.id"), unique=True
    )


class Membership(TimestampMixin, Base):
    __tablename__ = "memberships"
    __table_args__ = (
        CheckConstraint(
            "role IN ('owner','admin','member','viewer')", name="valid_role"
        ),
    )
    workspace_id: Mapped[UUID] = mapped_column(
        ForeignKey("workspaces.id"), primary_key=True
    )
    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("users.id"), primary_key=True, index=True
    )
    role: Mapped[str]


class Invitation(TimestampMixin, Base):
    __tablename__ = "invitations"
    __table_args__ = (
        CheckConstraint("role IN ('member','viewer')", name="invite_role"),
    )
    workspace_id: Mapped[UUID] = mapped_column(
        ForeignKey("workspaces.id"), primary_key=True
    )
    id: Mapped[UUID] = mapped_column(primary_key=True, server_default=func.uuidv7())
    created_by: Mapped[UUID] = mapped_column(ForeignKey("users.id"))
    token_digest: Mapped[bytes] = mapped_column(unique=True)
    role: Mapped[str]
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class Team(TimestampMixin, Base):
    __tablename__ = "teams"
    __table_args__ = (UniqueConstraint("workspace_id", "name"),)
    workspace_id: Mapped[UUID] = mapped_column(
        ForeignKey("workspaces.id"), primary_key=True
    )
    id: Mapped[UUID] = mapped_column(primary_key=True, server_default=func.uuidv7())
    name: Mapped[str] = mapped_column(String(80))


class TeamMember(Base):
    __tablename__ = "team_members"
    __table_args__ = (
        ForeignKeyConstraint(
            ["workspace_id", "team_id"],
            ["teams.workspace_id", "teams.id"],
            ondelete="CASCADE",
        ),
        ForeignKeyConstraint(
            ["workspace_id", "user_id"],
            ["memberships.workspace_id", "memberships.user_id"],
            ondelete="CASCADE",
        ),
    )
    workspace_id: Mapped[UUID] = mapped_column(primary_key=True)
    team_id: Mapped[UUID] = mapped_column(primary_key=True)
    user_id: Mapped[UUID] = mapped_column(primary_key=True)


class Installation(TimestampMixin, Base):
    __tablename__ = "installations"
    workspace_id: Mapped[UUID] = mapped_column(
        ForeignKey("workspaces.id"), primary_key=True
    )
    github_id: Mapped[int] = mapped_column(BigInteger, primary_key=True, index=True)
    account: Mapped[str]
    active: Mapped[bool]
    revision: Mapped[int]


class Repository(TimestampMixin, Base):
    __tablename__ = "repositories"
    __table_args__ = (
        ForeignKeyConstraint(
            ["workspace_id", "installation_id"],
            ["installations.workspace_id", "installations.github_id"],
        ),
        UniqueConstraint("workspace_id", "github_id"),
    )
    workspace_id: Mapped[UUID] = mapped_column(primary_key=True)
    id: Mapped[UUID] = mapped_column(primary_key=True, server_default=func.uuidv7())
    installation_id: Mapped[int] = mapped_column(BigInteger)
    github_id: Mapped[int] = mapped_column(BigInteger)
    full_name: Mapped[str]
    default_branch: Mapped[str]
    revision: Mapped[int]


class WebhookDelivery(Base):
    __tablename__ = "webhook_deliveries"
    id: Mapped[UUID] = mapped_column(primary_key=True)
    installation_id: Mapped[int] = mapped_column(BigInteger)
    event: Mapped[str]
    action: Mapped[str]
    received_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class AgentSession(TimestampMixin, Base):
    __tablename__ = "sessions"
    __table_args__ = (
        UniqueConstraint("workspace_id", "owner_id", "request_id"),
        CheckConstraint(
            "status IN ('queued','provisioning','reconciling','ready','pausing','paused','resuming','stopping','cancelled','failed','terminated')",
            name="session_status",
        ),
    )
    workspace_id: Mapped[UUID] = mapped_column(
        ForeignKey("workspaces.id"), primary_key=True
    )
    id: Mapped[UUID] = mapped_column(primary_key=True, server_default=func.uuidv7())
    owner_id: Mapped[UUID] = mapped_column(ForeignKey("users.id"), index=True)
    request_id: Mapped[UUID]
    title: Mapped[str] = mapped_column(String(120))
    status: Mapped[str]
    sandbox_id: Mapped[str | None] = mapped_column(unique=True)
    login_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("login_sessions.id", ondelete="SET NULL")
    )
    reserved: Mapped[bool] = mapped_column(server_default="false")
    create_attempted: Mapped[bool] = mapped_column(server_default="false")
    activity_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    renewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    stop_outcome: Mapped[str | None]


class SessionRepository(Base):
    __tablename__ = "session_repositories"
    __table_args__ = (
        ForeignKeyConstraint(
            ["workspace_id", "session_id"], ["sessions.workspace_id", "sessions.id"]
        ),
        ForeignKeyConstraint(
            ["workspace_id", "repository_id"],
            ["repositories.workspace_id", "repositories.id"],
        ),
    )
    workspace_id: Mapped[UUID] = mapped_column(primary_key=True)
    session_id: Mapped[UUID] = mapped_column(primary_key=True)
    repository_id: Mapped[UUID] = mapped_column(primary_key=True)
    installation_id: Mapped[int] = mapped_column(BigInteger)
    github_id: Mapped[int] = mapped_column(BigInteger)
    branch: Mapped[str]
    checkout_path: Mapped[str | None]
    head_sha: Mapped[str | None]


class SessionEvent(Base):
    __tablename__ = "session_events"
    __table_args__ = (
        ForeignKeyConstraint(
            ["workspace_id", "session_id"], ["sessions.workspace_id", "sessions.id"]
        ),
    )
    workspace_id: Mapped[UUID] = mapped_column(primary_key=True)
    session_id: Mapped[UUID] = mapped_column(primary_key=True)
    sequence: Mapped[int] = mapped_column(primary_key=True, autoincrement=False)
    status: Mapped[str]
    reason: Mapped[str]
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class WorkflowStart(Base):
    """One dispatch ledger row per business operation."""

    __tablename__ = "workflow_starts"
    __table_args__ = (
        CheckConstraint(
            "status IN ('pending','sending','started','done','blocked','cancelled')",
            name="start_status",
        ),
        UniqueConstraint("workspace_id", "kind", "target_id"),
        Index("ix_dispatch_due", "status", "retry_at"),
    )
    workspace_id: Mapped[UUID] = mapped_column(
        ForeignKey("workspaces.id"), primary_key=True
    )
    id: Mapped[UUID] = mapped_column(primary_key=True, server_default=func.uuidv7())
    kind: Mapped[str]
    target_id: Mapped[UUID]
    status: Mapped[str]
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    attempts: Mapped[int] = mapped_column(server_default="0")
    first_attempt_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    retry_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    run_id: Mapped[str | None]
    last_error: Mapped[str | None]
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
