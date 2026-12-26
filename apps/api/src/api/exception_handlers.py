from collections.abc import Mapping
from http import HTTPStatus

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, Response
from fastapi.utils import is_body_allowed_for_status_code
from starlette.exceptions import HTTPException as StarletteHTTPException

from api.exceptions import (
    AppError,
    AuthenticationError,
    AuthorizationError,
    ConflictError,
    NotFoundError,
    ValidationError,
)
from api.schemas.errors import ErrorDetails, ErrorResponse, FieldError


def _error_response(
    request: Request,
    status_code: int,
    *,
    code: str,
    message: str,
    details: list[FieldError] | None = None,
    headers: Mapping[str, str] | None = None,
) -> JSONResponse:
    body = ErrorResponse(
        error=ErrorDetails(
            code=code,
            message=message,
            request_id=getattr(request.state, "request_id", None),
            details=details,
        )
    )
    return JSONResponse(
        status_code=status_code,
        content=body.model_dump(mode="json"),
        headers=headers,
    )


def register_exception_handlers(app: FastAPI) -> None:
    def register(error_type: type[AppError], status_code: int) -> None:
        @app.exception_handler(error_type)
        async def handle(request: Request, exc: AppError) -> JSONResponse:
            return _error_response(
                request, status_code, code=exc.code, message=exc.message
            )

    register(AuthenticationError, 401)
    register(AuthorizationError, 403)
    register(NotFoundError, 404)
    register(ConflictError, 409)
    register(ValidationError, 422)

    @app.exception_handler(RequestValidationError)
    async def handle_request_validation(
        request: Request,
        exc: RequestValidationError,
    ) -> JSONResponse:
        return _error_response(
            request,
            422,
            code="REQUEST_VALIDATION_ERROR",
            message="The request contains invalid data.",
            details=[
                FieldError(location=tuple(error["loc"]), code=error["type"])
                for error in exc.errors()
            ],
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http(request: Request, exc: StarletteHTTPException) -> Response:
        status = exc.status_code
        if not is_body_allowed_for_status_code(status):
            return Response(status_code=status, headers=exc.headers)

        try:
            message = HTTPStatus(status).phrase
        except ValueError:
            message = "HTTP error"

        return _error_response(
            request,
            status,
            code=f"HTTP_{status}",
            message=message,
            headers=exc.headers,
        )

    @app.exception_handler(Exception)
    async def handle_exception(request: Request, exc: Exception) -> JSONResponse:
        return _error_response(
            request,
            500,
            code="INTERNAL_SERVER_ERROR",
            message="An unexpected error occurred.",
        )
