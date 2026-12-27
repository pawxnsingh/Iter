from typing import Literal

from pydantic import Field
from pydantic_settings import SettingsConfigDict

from config.base import SettingsBase


class APISettings(SettingsBase):
    model_config = SettingsConfigDict(env_prefix="API_")

    host: str = Field(default="0.0.0.0", min_length=1)
    port: int = Field(default=8000, ge=1, le=65535)
    reload: bool = False
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = "INFO"
    cors_origins: tuple[str, ...] = ()
