from typing import Annotated
from uuid import UUID

from api.auth.dependencies import AuthenticatedUser, SessionDigest, WebSettings
from api.dependencies import DBSession
from api.workspaces import directory, github, sessions
from fastapi import APIRouter, Depends, Path

router = APIRouter(prefix="/workspaces")


async def github_client(
    db: DBSession, user: AuthenticatedUser, digest: SessionDigest, settings: WebSettings
) -> github.GitHub:
    return await github.GitHub.for_user(db, user.id, digest, settings)


GithubClient = Annotated[github.GitHub, Depends(github_client)]
InstallId = Annotated[int, Path(gt=0, le=2**63 - 1)]


@router.get("")
async def index(
    db: DBSession, user: AuthenticatedUser, settings: WebSettings
) -> dict[str, object]:
    return {
        "username": user.username,
        "workspaces": await directory.directory(db, user),
        "app_slug": settings.github_app_slug,
    }


@router.post("", status_code=201)
async def create(
    body: directory.Named, db: DBSession, user: AuthenticatedUser
) -> dict[str, UUID]:
    return await directory.organization(db, user, body)


@router.get("/{wid}")
async def details(
    wid: UUID, db: DBSession, user: AuthenticatedUser
) -> dict[str, object]:
    return await directory.details(db, user, wid)


@router.patch("/{wid}", status_code=204)
async def rename(
    wid: UUID, body: directory.Named, db: DBSession, user: AuthenticatedUser
) -> None:
    await directory.rename(db, user, wid, body)


@router.post("/{wid}/invitations", status_code=201)
async def invite(
    wid: UUID, body: directory.Invite, db: DBSession, user: AuthenticatedUser
) -> dict[str, str]:
    return {"token": await directory.invite(db, user, wid, body.role)}


@router.delete("/{wid}/invitations/{invitation_id}", status_code=204)
async def revoke(
    wid: UUID, invitation_id: UUID, db: DBSession, user: AuthenticatedUser
) -> None:
    await directory.revoke(db, user, wid, invitation_id)


@router.post("/{wid}/join", status_code=204)
async def join(
    wid: UUID, body: directory.Accept, db: DBSession, user: AuthenticatedUser
) -> None:
    await directory.accept(db, user, wid, body.token)


@router.patch("/{wid}/members/{uid}", status_code=204)
async def member(
    wid: UUID,
    uid: UUID,
    body: directory.MemberChange,
    db: DBSession,
    user: AuthenticatedUser,
) -> None:
    await directory.change_member(db, user, wid, uid, body.role)


@router.post("/{wid}/teams", status_code=204)
async def new_team(
    wid: UUID, body: directory.Named, db: DBSession, user: AuthenticatedUser
) -> None:
    await directory.create_team(db, user, wid, body.name)


@router.patch("/{wid}/teams/{tid}", status_code=204)
async def team(
    wid: UUID,
    tid: UUID,
    body: directory.TeamChange,
    db: DBSession,
    user: AuthenticatedUser,
) -> None:
    await directory.update_team(db, user, wid, tid, body)


@router.delete("/{wid}/teams/{tid}", status_code=204)
async def delete_team(
    wid: UUID, tid: UUID, db: DBSession, user: AuthenticatedUser
) -> None:
    await directory.delete_team(db, user, wid, tid)


@router.get("/{wid}/installations")
async def installations(
    wid: UUID, db: DBSession, user: AuthenticatedUser, client: GithubClient
) -> list[dict[str, str]]:
    return await github.available(db, user.id, wid, client)


@router.post("/{wid}/installations/{iid}", status_code=204)
async def link(
    wid: UUID,
    iid: InstallId,
    db: DBSession,
    user: AuthenticatedUser,
    client: GithubClient,
) -> None:
    await github.link(db, user.id, wid, client, iid)


@router.delete("/{wid}/installations/{iid}", status_code=204)
async def disconnect(
    wid: UUID, iid: InstallId, db: DBSession, user: AuthenticatedUser
) -> None:
    await github.disconnect(db, user.id, wid, iid)


@router.post("/{wid}/repositories/sync")
async def sync(
    wid: UUID, db: DBSession, user: AuthenticatedUser, client: GithubClient
) -> list[dict[str, object]]:
    return await github.sync(db, user.id, wid, client)


@router.post("/{wid}/sessions", status_code=201)
async def create_session(
    wid: UUID,
    body: sessions.CreateSession,
    db: DBSession,
    user: AuthenticatedUser,
    client: GithubClient,
) -> dict[str, UUID]:
    return {"id": await sessions.create(db, user.id, wid, client, body)}


@router.get("/{wid}/sessions")
async def list_sessions(
    wid: UUID, db: DBSession, user: AuthenticatedUser
) -> list[dict[str, object]]:
    return await sessions.listing(db, wid, user.id)


@router.get("/{wid}/sessions/{sid}")
async def session_detail(
    wid: UUID, sid: UUID, db: DBSession, user: AuthenticatedUser
) -> dict[str, object]:
    return await sessions.detail(db, wid, user.id, sid)


@router.post("/{wid}/sessions/{sid}/cancel", status_code=204)
async def cancel(wid: UUID, sid: UUID, db: DBSession, user: AuthenticatedUser) -> None:
    await sessions.cancel(db, wid, user.id, sid)


@router.post("/{wid}/sessions/{sid}/pause", status_code=204)
async def pause(wid: UUID, sid: UUID, db: DBSession, user: AuthenticatedUser) -> None:
    await sessions.pause(db, wid, user.id, sid)


@router.post("/{wid}/sessions/{sid}/resume", status_code=204)
async def resume(
    wid: UUID, sid: UUID, db: DBSession, user: AuthenticatedUser, client: GithubClient
) -> None:
    await sessions.resume(db, wid, user.id, sid, client)
