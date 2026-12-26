import logging
from time import perf_counter

from starlette.types import ASGIApp, Message, Receive, Scope, Send

logger = logging.getLogger("api.access")


class RequestLoggingMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(
        self,
        scope: Scope,
        receive: Receive,
        send: Send,
    ) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        start = perf_counter()
        status: int | None = None
        logged = False

        def log_request() -> None:
            route = scope.get("route")
            logger.info(
                "http.request",
                extra={
                    "method": scope["method"],
                    "route": getattr(route, "path", None),
                    "status": status,
                    "duration_ms": round((perf_counter() - start) * 1000, 2),
                },
            )

        async def send_with_logging(message: Message) -> None:
            nonlocal status, logged
            await send(message)

            if message["type"] == "http.response.start":
                status = message["status"]
            elif message["type"] == "http.response.pathsend" or (
                message["type"] == "http.response.body" and not message.get("more_body")
            ):
                # Starlette runs background tasks after sending the final body.
                logged = True
                log_request()

        try:
            await self.app(scope, receive, send_with_logging)
        except Exception:
            if status is None:
                status = 500
            raise
        finally:
            if not logged:
                log_request()
