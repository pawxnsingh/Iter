from typing import Annotated, Literal

from pydantic import AfterValidator, AnyHttpUrl, Field
from pydantic_settings import SettingsConfigDict

from config.base import SettingsBase


def _validate_origin(value: str) -> str:
    url = AnyHttpUrl(value)
    if (
        url.path not in (None, "/")
        or url.username is not None
        or url.password is not None
        or url.query is not None
        or url.fragment is not None
        or "*" in (url.host or "")
    ):
        raise ValueError("Expected an HTTP(S) origin with a host and optional port")
    return str(url).removesuffix("/")


CorsOrigin = Annotated[str, AfterValidator(_validate_origin)]


class APISettings(SettingsBase):
    model_config = SettingsConfigDict(env_prefix="API_")

    host: str = Field(default="0.0.0.0", min_length=1)
    port: int = Field(default=8000, ge=1, le=65535)
    reload: bool = False
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = "INFO"
    cors_origins: tuple[CorsOrigin, ...] = ()
