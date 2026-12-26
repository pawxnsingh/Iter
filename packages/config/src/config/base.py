from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# Only load the workspace .env when running from the source checkout.
_ROOT = Path(__file__).resolve().parents[4]
_ENV_FILE = _ROOT / ".env" if (_ROOT / "pnpm-workspace.yaml").is_file() else None


class SettingsBase(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=_ENV_FILE,
        env_file_encoding="utf-8",
        extra="ignore",
    )
