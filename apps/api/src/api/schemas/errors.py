from pydantic import BaseModel


class FieldError(BaseModel):
    location: tuple[str | int, ...]
    code: str


class ErrorDetails(BaseModel):
    code: str
    message: str
    request_id: str | None = None
    details: list[FieldError] | None = None


class ErrorResponse(BaseModel):
    error: ErrorDetails
