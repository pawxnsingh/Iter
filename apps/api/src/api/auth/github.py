import httpx
from config import AuthSettings
from cryptography.fernet import Fernet
from fastapi import HTTPException
from pydantic import BaseModel, Field, SecretStr, ValidationError

from api.exceptions import AuthenticationError


class Callback(BaseModel):
    code: str = Field(min_length=1, max_length=512)
    code_verifier: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$")
    redirect_uri: str = Field(max_length=512)


class GitHubUser(BaseModel):
    id: int = Field(gt=0, le=2**63 - 1)
    login: str = Field(min_length=1)
    name: str | None = None


class TokenResponse(BaseModel):
    access_token: SecretStr | None = None
    error: str | None = None


def token_cipher(settings: AuthSettings) -> Fernet:
    if not settings.github_token_key:
        raise HTTPException(status_code=503)
    try:
        return Fernet(settings.github_token_key.get_secret_value().encode())
    except ValueError as exc:
        raise HTTPException(status_code=503) from exc


async def authenticate(
    callback: Callback, settings: AuthSettings
) -> tuple[GitHubUser, bytes]:
    if not settings.github_client_id or not settings.github_client_secret:
        raise HTTPException(status_code=503)

    try:
        async with httpx.AsyncClient(timeout=10, follow_redirects=False) as client:
            result = await client.post(
                "https://github.com/login/oauth/access_token",
                headers={"Accept": "application/json"},
                data={
                    "client_id": settings.github_client_id,
                    "client_secret": settings.github_client_secret.get_secret_value(),
                    **callback.model_dump(),
                },
            )
            result.raise_for_status()
            token = TokenResponse.model_validate_json(result.content)
            if token.error == "bad_verification_code":
                raise AuthenticationError()
            if token.error or not token.access_token:
                raise HTTPException(status_code=502)
            profile = await client.get(
                "https://api.github.com/user",
                headers={
                    "Accept": "application/vnd.github+json",
                    "Authorization": f"Bearer {token.access_token.get_secret_value()}",
                },
            )
            if profile.status_code == 401:
                raise AuthenticationError()
            profile.raise_for_status()
            github = GitHubUser.model_validate_json(profile.content)
            # Bind the encrypted grant to its immutable provider account.
            grant = f"{github.id}:{token.access_token.get_secret_value()}".encode()
            return github, token_cipher(settings).encrypt(grant)
    except (httpx.HTTPError, ValidationError) as exc:
        raise HTTPException(status_code=502) from exc
