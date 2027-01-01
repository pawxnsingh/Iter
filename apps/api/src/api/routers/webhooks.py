import hmac
from uuid import UUID

from api.dependencies import DBSession
from api.exceptions import AuthorizationError
from api.workspaces.webhooks import Event, receive
from config import AuthSettings
from fastapi import APIRouter, HTTPException, Request
from pydantic import ValidationError

router = APIRouter(prefix="/webhooks")


@router.post("/github", status_code=204)
async def webhook(request: Request, db: DBSession) -> None:
    settings: AuthSettings = request.app.state.auth_settings
    if not settings.github_webhook_secret:
        raise HTTPException(status_code=503)
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > 2_000_000:
            raise HTTPException(status_code=413)
        body.extend(chunk)
    expected = (
        "sha256="
        + hmac.digest(
            settings.github_webhook_secret.get_secret_value().encode(), body, "sha256"
        ).hex()
    )
    if not hmac.compare_digest(
        expected.encode(), request.headers.get("x-hub-signature-256", "").encode()
    ):
        raise AuthorizationError()
    event = request.headers.get("x-github-event", "")
    if event not in {"installation", "installation_repositories"}:
        return
    try:
        delivery = UUID(request.headers.get("x-github-delivery", ""))
        data = Event.model_validate_json(bytes(body))
    except (ValueError, ValidationError) as exc:
        raise HTTPException(status_code=400) from exc
    await receive(db, delivery, event, data)
