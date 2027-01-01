from api.auth import github
from api.auth.dependencies import AuthenticatedUser, SessionDigest, WebSettings
from api.auth.service import AuthService, CurrentUser, SessionGrant
from api.dependencies import DBSession
from fastapi import APIRouter, Response

router = APIRouter(prefix="/auth")


@router.post("/github/callback")
async def github_callback(
    callback: github.Callback,
    settings: WebSettings,
    session: DBSession,
    response: Response,
) -> SessionGrant:
    profile, grant = await github.authenticate(callback, settings)
    response.headers["Cache-Control"] = "no-store"
    return await AuthService(session).sign_in(profile, settings.session_days, grant)


@router.get("/me")
async def me(user: AuthenticatedUser, response: Response) -> CurrentUser:
    response.headers["Cache-Control"] = "no-store"
    return user


@router.post("/logout", status_code=204)
async def logout(session: DBSession, digest: SessionDigest) -> None:
    await AuthService(session).logout(digest, all_devices=False)


@router.post("/logout-all", status_code=204)
async def logout_all(session: DBSession, digest: SessionDigest) -> None:
    await AuthService(session).logout(digest, all_devices=True)
