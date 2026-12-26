from typing import ClassVar


class AppError(Exception):
    code: ClassVar[str] = "APPLICATION_ERROR"
    message: ClassVar[str] = "An application error occurred."

    def __init__(self) -> None:
        super().__init__(self.message)


class NotFoundError(AppError):
    code: ClassVar[str] = "NOT_FOUND"
    message: ClassVar[str] = "The requested resource was not found."


class ConflictError(AppError):
    code: ClassVar[str] = "CONFLICT"
    message: ClassVar[str] = "The resource already exists."


class AuthenticationError(AppError):
    code: ClassVar[str] = "AUTHENTICATION_ERROR"
    message: ClassVar[str] = "Authentication is required."


class AuthorizationError(AppError):
    code: ClassVar[str] = "AUTHORIZATION_ERROR"
    message: ClassVar[str] = "Permission denied."


class ValidationError(AppError):
    code: ClassVar[str] = "VALIDATION_ERROR"
    message: ClassVar[str] = "The provided data is invalid."
