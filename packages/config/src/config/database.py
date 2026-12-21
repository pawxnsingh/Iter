from pydantic import Field, PostgresDsn
from pydantic_settings import BaseSettings, SettingsConfigDict


class DatabaseSettings(BaseSettings):
    url: PostgresDsn = Field(description="postgres database url")
    
    pool_size: int = Field(
        5, gt=0, description="Number of connections retained for reuse"
    )
    max_overflow: int = Field(5, ge=0, description="Additional temporary connection capacity")

    pool_timeout: float = Field(10.0, gt=0, description="Maximum wait for an available pooled connection")
    
    pool_recycle: int = Field(-1, ge=-1, description="Maximum connection age before replacement on checkout; -1 disables it")
    
    pool_pre_ping: bool = Field(True, description="Checks whether a reused connection is alive")

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        env_prefix="DATABASE_",
    )
