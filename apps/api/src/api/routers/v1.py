from api.routers import auth, webhooks, workspaces
from fastapi import APIRouter

router = APIRouter(prefix="/api/v1")
router.include_router(auth.router)
router.include_router(workspaces.router)
router.include_router(webhooks.router)


@router.get("")
async def version() -> dict[str, str]:
    return {"version": "v1"}
