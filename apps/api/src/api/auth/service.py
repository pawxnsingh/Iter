import hashlib
import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID

from db.auth import Identity, LoginSession, User
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from api.auth.github import GitHubUser
from api.auth.repository import AuthRepository
from api.exceptions import AuthenticationError
from api.workspaces.directory import ensure_personal


class CurrentUser(BaseModel):
    id: UUID
    display_name: str | None
    username: str


class SessionGrant(BaseModel):
    token: str
    expires_at: datetime


class AuthService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = AuthRepository(session)

    async def sign_in(
        self, github: GitHubUser, session_days: int, grant: bytes
    ) -> SessionGrant:
        token = secrets.token_urlsafe(32)
        async with self.session.begin():
            await self.repo.lock_github_id(github.id)
            account = await self.repo.github_account(github.id)
            if account is None:
                user = User(display_name=github.name)
                self.repo.add(user)
                await self.session.flush()
                identity = Identity(
                    user_id=user.id,
                    provider="github",
                    external_id=str(github.id),
                    username=github.login,
                )
                self.repo.add(identity)
            else:
                user, identity = account
                identity.username = github.login
                user.display_name = github.name

            await ensure_personal(self.session, user.id, github.login)
            expires_at = datetime.now(UTC) + timedelta(days=session_days)
            self.repo.add(
                LoginSession(
                    user_id=user.id,
                    github_token=grant,
                    token_digest=hashlib.sha256(token.encode()).digest(),
                    expires_at=expires_at,
                )
            )
        return SessionGrant(token=token, expires_at=expires_at)

    async def current_user(self, digest: bytes) -> CurrentUser:
        async with self.session.begin():
            account = await self.repo.current_account(digest)
            if account is None:
                raise AuthenticationError()
            user, identity = account
            return CurrentUser(
                id=user.id, display_name=user.display_name, username=identity.username
            )

    async def logout(self, digest: bytes, *, all_devices: bool) -> None:
        async with self.session.begin():
            account = await self.repo.current_account(digest)
            if account is None:
                raise AuthenticationError()
            await self.repo.revoke(account[0].id, None if all_devices else digest)
