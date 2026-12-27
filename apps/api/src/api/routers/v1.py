from fastapi import APIRouter

router = APIRouter(prefix="/api/v1")


@router.get("")
async def version() -> dict[str, str]:
    return {"version": "v1"}
