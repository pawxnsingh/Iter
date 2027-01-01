import uvicorn
from config import APISettings, AuthSettings
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from observability import get_logging_config
from starlette.types import ASGIApp

from api.exception_handlers import register_exception_handlers
from api.lifespan import lifespan
from api.middleware.request_id import RequestIDMiddleware
from api.middleware.request_logging import RequestLoggingMiddleware
from api.routers import health, v1


def create_app() -> ASGIApp:
    settings = APISettings()
    app = FastAPI(lifespan=lifespan)
    app.state.auth_settings = AuthSettings()

    register_exception_handlers(app)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,
        allow_methods=("GET", "POST", "PUT", "PATCH", "DELETE"),
        allow_headers=("Authorization", "Content-Type"),
        expose_headers=("X-Request-ID",),
        max_age=600,
    )
    app.add_middleware(RequestLoggingMiddleware)
    app.add_middleware(RequestIDMiddleware)

    app.include_router(health.router)
    app.include_router(v1.router)

    @app.get("/")
    async def root() -> JSONResponse:
        return JSONResponse(
            {"status": "server is still rollin"},
        )

    return app


def main() -> None:
    settings = APISettings()
    uvicorn.run(
        "api.main:create_app",
        host=settings.host,
        factory=True,
        port=settings.port,
        reload=settings.reload,
        log_config=get_logging_config(
            service_name="control-plane",
            log_level=settings.log_level,
            logger_names=("api", "uvicorn"),
            extra_fields=("method", "route", "status", "duration_ms"),
        ),
        loop="auto",
        access_log=False,
    )


if __name__ == "__main__":
    main()
