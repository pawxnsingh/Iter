from pydantic import Field, SecretStr
from pydantic_settings import SettingsConfigDict

from config.base import SettingsBase


class AuthSettings(SettingsBase):
    model_config = SettingsConfigDict(env_prefix="AUTH_")

    # Keep health probes available before the GitHub App is provisioned.
    web_secret: SecretStr | None = Field(default=None, min_length=32)
    github_client_id: str | None = None
    github_client_secret: SecretStr | None = None
    session_days: int = Field(default=30, ge=1, le=90)
    github_token_key: SecretStr | None = None
    github_private_key_path: str | None = None
    github_webhook_secret: SecretStr | None = None
    github_app_slug: str | None = Field(default=None, pattern=r"^[A-Za-z0-9-]*$")
