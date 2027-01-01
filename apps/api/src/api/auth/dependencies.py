import hmac
import re
import time
from typing import Annotated

from config import AuthSettings
from fastapi import Depends, HTTPException, Request

from api.auth.service import AuthService, CurrentUser
from api.dependencies import DBSession
from api.exceptions import AuthenticationError, AuthorizationError


async def verify_web_request(request: Request) -> AuthSettings:
    """Accept only short-lived, request-bound assertions from the Next.js server."""
    settings: AuthSettings = request.app.state.auth_settings
    if not settings.web_secret:
        raise HTTPException(status_code=503)

    timestamp = request.headers.get("x-iter-time", "")
    signature = request.headers.get("x-iter-signature", "")
    digest = request.headers.get("x-iter-session", "")
    if (
        not re.fullmatch(r"[0-9]{10}", timestamp)
        or abs(time.time() - int(timestamp)) > 30
        or not re.fullmatch(r"[a-f0-9]{64}", signature)
        or (digest and not re.fullmatch(r"[a-f0-9]{64}", digest))
    ):
        raise AuthorizationError()

    # Identical framing in the server-only Next.js client. No browser-supplied
    # user ID or cookie is accepted directly by the control plane.
    prefix = f"{timestamp}\n{request.method}\n{request.url.path}\n{digest}\n"
    expected = hmac.digest(
        settings.web_secret.get_secret_value().encode(),
        prefix.encode() + await request.body(),
        "sha256",
    )
    if not hmac.compare_digest(expected, bytes.fromhex(signature)):
        raise AuthorizationError()
    return settings


WebSettings = Annotated[AuthSettings, Depends(verify_web_request)]


async def session_digest(request: Request, settings: WebSettings) -> bytes:
    digest = request.headers.get("x-iter-session")
    if not digest:
        raise AuthenticationError()
    return bytes.fromhex(digest)


SessionDigest = Annotated[bytes, Depends(session_digest)]


async def get_current_user(session: DBSession, digest: SessionDigest) -> CurrentUser:
    return await AuthService(session).current_user(digest)


AuthenticatedUser = Annotated[CurrentUser, Depends(get_current_user)]
