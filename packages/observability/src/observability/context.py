from collections.abc import Generator
from contextlib import contextmanager
from contextvars import ContextVar

request_id_var: ContextVar[str | None] = ContextVar(
    "request_id",
    default=None,
)
_last_error: ContextVar[tuple[object, str] | None] = ContextVar(
    "last_error",
    default=None,
)


def get_request_id(exc: BaseException | None = None) -> str | None:
    """Use the active ID, or recover it when Uvicorn logs a propagated error."""
    request_id = request_id_var.get()
    if request_id is not None or exc is None:
        return request_id

    error = _last_error.get()
    if error is None:
        return None
    marker, request_id = error
    return request_id if marker is vars(exc).get("_iter_error_marker") else None


@contextmanager
def bind_request_id(request_id: str) -> Generator[None, None, None]:
    """Bind a correlation ID for the duration of a request or worker job."""
    _last_error.set(None)
    token = request_id_var.set(request_id)
    try:
        yield
    except Exception as exc:
        # A shared exception can escape multiple tasks. Keep the ID task-local
        # and retain only a marker so we don't keep the traceback alive.
        marker = vars(exc).setdefault("_iter_error_marker", object())
        _last_error.set((marker, request_id))
        raise
    finally:
        request_id_var.reset(token)
