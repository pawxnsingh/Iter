from pathlib import Path

from pydantic import Field, SecretStr

from config.base import SettingsBase


class RuntimeSettings(SettingsBase):
    temporal_address: str = "127.0.0.1:7233"
    temporal_namespace: str = "default"
    temporal_queue: str = "iter-sessions"
    e2b_api_key: SecretStr = Field(min_length=1)
    e2b_template: str = Field(default="base", min_length=1)
    iter_receipts_dir: Path = Path(".iter/receipts")
    iter_idle_seconds: int = Field(default=900, ge=15, le=86400)
