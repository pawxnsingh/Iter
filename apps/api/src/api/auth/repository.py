from uuid import UUID

from db.auth import Identity, LoginSession, User
from sqlalchemy import BigInteger, cast, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession


class AuthRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    def add(self, entity: User | Identity | LoginSession) -> None:
        self.session.add(entity)

    async def lock_github_id(self, github_id: int) -> None:
        # A missing identity has no row to lock. Serialize only sign-ins for this
        # GitHub ID until commit, including two concurrent first logins.
        await self.session.execute(
            select(func.pg_advisory_xact_lock(cast(github_id, BigInteger)))
        )

    async def github_account(self, github_id: int) -> tuple[User, Identity] | None:
        result = await self.session.execute(
            select(User, Identity)
            .join(Identity)
            .where(
                Identity.provider == "github", Identity.external_id == str(github_id)
            )
        )
        row = result.one_or_none()
        return (row[0], row[1]) if row else None

    async def current_account(self, digest: bytes) -> tuple[User, Identity] | None:
        result = await self.session.execute(
            select(User, Identity)
            .join(Identity, Identity.user_id == User.id)
            .join(LoginSession, LoginSession.user_id == User.id)
            .where(
                Identity.provider == "github",
                LoginSession.token_digest == digest,
                LoginSession.revoked_at.is_(None),
                LoginSession.expires_at > func.now(),
            )
        )
        row = result.one_or_none()
        return (row[0], row[1]) if row else None

    async def revoke(self, user_id: UUID, digest: bytes | None) -> None:
        query = update(LoginSession).where(
            LoginSession.user_id == user_id,
            LoginSession.revoked_at.is_(None),
            LoginSession.expires_at > func.now(),
        )
        if digest is not None:
            query = query.where(LoginSession.token_digest == digest)
        await self.session.execute(
            query.values(revoked_at=func.now(), github_token=None)
        )
