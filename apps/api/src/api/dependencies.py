from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker


async def get_db_session(req: Request) -> AsyncIterator[AsyncSession]:
    session_factory: async_sessionmaker[AsyncSession] = req.app.state.session_factory

    async with session_factory() as session:
        yield session


DBSession = Annotated[AsyncSession, Depends(get_db_session)]
