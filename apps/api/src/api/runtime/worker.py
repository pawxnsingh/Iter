"""Worker process. FastAPI only commits intents and lifecycle commands."""

import asyncio
import logging

from config import AuthSettings, DatabaseSettings
from config.runtime import RuntimeSettings
from db import create_engine, create_session_factory
from pydantic_settings import SettingsConfigDict
from sqlalchemy import text
from temporalio.client import Client
from temporalio.worker import Worker

from api.auth.github import token_cipher
from api.runtime.activities import Activities
from api.runtime.dispatch import Dispatcher, Journal
from api.runtime.provider import E2BCloud
from api.runtime.workflow import SessionLifecycle
from api.workspaces.github import sign_app


class WorkerDatabase(DatabaseSettings):
    model_config = SettingsConfigDict(env_file=(".env", ".env.worker"))


async def serve() -> None:
    cfg = RuntimeSettings()
    auth = AuthSettings()
    # Fail before claiming work if the worker cannot read grants or sign app requests.
    token_cipher(auth)
    sign_app(auth)
    settings = WorkerDatabase()
    engine = create_engine(
        database_url=str(settings.url),
        pool_size=settings.pool_size,
        max_overflow=settings.max_overflow,
        pool_timeout=settings.pool_timeout,
        pool_recycle=settings.pool_recycle,
        pool_pre_ping=settings.pool_pre_ping,
    )
    try:
        async with engine.connect() as conn:
            if not await conn.scalar(
                text(
                    "SELECT current_user='iter_worker' AND row_security_active('workflow_starts'::regclass)"
                )
            ):
                raise RuntimeError("Use the iter_worker database role with RLS enabled")
        journal = Journal(cfg.iter_receipts_dir)
        factory = create_session_factory(engine)
        activities = Activities(
            factory, E2BCloud(cfg), auth, journal, cfg.iter_idle_seconds
        )
        delay = 1
        while True:
            try:
                client = await Client.connect(
                    cfg.temporal_address, namespace=cfg.temporal_namespace
                )
                break
            except (RuntimeError, OSError):
                logging.getLogger(__name__).warning("Waiting for Temporal")
                await asyncio.sleep(delay)
                delay = min(30, delay * 2)
        dispatcher = Dispatcher(factory, client, cfg.temporal_queue, journal)
        async with Worker(
            client,
            task_queue=cfg.temporal_queue,
            workflows=[SessionLifecycle],
            activities=[activities.step],
            max_concurrent_activities=16,
        ):
            logging.getLogger(__name__).info("Listening on %s", cfg.temporal_queue)
            await dispatcher.run()
    finally:
        await engine.dispose()


def main() -> None:
    logging.basicConfig(level=logging.INFO)
    asyncio.run(serve())


if __name__ == "__main__":
    main()
