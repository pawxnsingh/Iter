from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from config import DatabaseSettings
from db import create_engine, create_session_factory
from fastapi import FastAPI


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    # create a engine, on startup
    settings = DatabaseSettings()

    # add session factory to the
    engine = create_engine(
        database_url=str(settings.url),
        pool_size=settings.pool_size,
        max_overflow=settings.max_overflow,
        pool_timeout=settings.pool_timeout,
        pool_recycle=settings.pool_recycle,
        pool_pre_ping=settings.pool_pre_ping,
    )

    try:
        app.state.session_factory = create_session_factory(engine)

        yield
    finally:
        # dispose an engine of fastapi, after shutdown
        await engine.dispose()
