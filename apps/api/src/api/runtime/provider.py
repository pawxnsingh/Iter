"""Only this adapter talks to E2B. No platform keys enter a guest."""

import base64
import contextlib
import re
import shlex
from typing import Protocol

from config.runtime import RuntimeSettings
from e2b import AsyncSandbox, SandboxNotFoundException, SandboxQuery, SandboxState
from e2b.exceptions import (
    AuthenticationException,
    InvalidArgumentException,
    TemplateNotFoundException,
)


class Rejected(Exception):
    """Confirmed rejection without a new guest."""


TTL = 1800


class SandboxProvider(Protocol):
    async def create(self, operation: str) -> str: ...
    async def find(self, operation: str) -> str | None: ...
    async def state(self, sid: str, operation: str) -> str: ...
    async def checkout(
        self, sid: str, path: str, name: str, branch: str, token: str
    ) -> str | None: ...
    async def renew(self, sid: str) -> None: ...
    async def pause(self, sid: str) -> None: ...
    async def resume(self, sid: str) -> None: ...
    async def terminate(self, sid: str) -> None: ...


class E2BCloud:
    def __init__(self, settings: RuntimeSettings) -> None:
        self.key = settings.e2b_api_key.get_secret_value()
        self.template = settings.e2b_template

    async def create(self, operation: str) -> str:
        try:
            vm = await AsyncSandbox.create(
                template=self.template,
                api_key=self.key,
                timeout=TTL,
                secure=True,
                idempotency_key=operation,
                metadata={"iter_operation": operation},
                network={
                    "allow_public_traffic": False,
                    "allow_out": ["github.com"],
                    "deny_out": ["0.0.0.0/0"],
                },
                lifecycle={"on_timeout": "pause", "auto_resume": False},
            )
        except (
            AuthenticationException,
            InvalidArgumentException,
            TemplateNotFoundException,
        ) as exc:
            raise Rejected() from exc
        return vm.sandbox_id

    async def find(self, operation: str) -> str | None:
        pages = AsyncSandbox.list(
            query=SandboxQuery(
                metadata={"iter_operation": operation},
                state=[SandboxState.RUNNING, SandboxState.PAUSED],
            ),
            api_key=self.key,
        )
        matches: list[str] = []
        while pages.has_next:
            matches.extend(
                s.sandbox_id
                for s in await pages.next_items()
                if s.metadata.get("iter_operation") == operation
            )
        if len(matches) > 1:
            raise RuntimeError("Ambiguous sandbox ownership")
        return matches[0] if matches else None

    async def state(self, sid: str, operation: str) -> str:
        try:
            info = await AsyncSandbox.get_info(sid, api_key=self.key)
        except SandboxNotFoundException:
            return "missing"
        if info.metadata.get("iter_operation") != operation:
            raise RuntimeError("Sandbox ownership mismatch")
        life = info.lifecycle
        if (
            not life
            or life["on_timeout"] != "pause"
            or life["auto_resume"]
            or life.get("paused_retention") is not None
            or not info.network
            or info.network.get("allow_public_traffic") is not False
            or set(info.network.get("allow_out") or []) != {"github.com"}
            or "0.0.0.0/0" not in (info.network.get("deny_out") or [])
        ):
            return "unsafe"
        return str(info.state)

    async def checkout(
        self, sid: str, path: str, name: str, branch: str, token: str
    ) -> str | None:
        if not re.fullmatch(r"[A-Za-z0-9-]+/[A-Za-z0-9_.-]+", name) or not re.fullmatch(
            r"/home/user/iter/[0-9]+", path
        ):
            raise ValueError("Invalid checkout")
        vm = await AsyncSandbox.connect(sid, timeout=TTL, api_key=self.key)
        url = f"https://github.com/{name}.git"
        auth = base64.b64encode(f"x-access-token:{token}".encode()).decode()
        # No shell interpolation of credentials, credential helper or token in .git/config.
        # Rename the complete checkout atomically. A retry may find it in place.
        cmd = f"""set -eu
umask 077
mkdir -p /home/user/iter
if [ ! -d {path}/.git ]; then
    tmp=$(mktemp -d /home/user/iter/.clone-XXXXXXXX)
    trap 'rm -rf "$tmp"' EXIT
    git -c credential.helper= -c http.followRedirects=false clone --single-branch -- {url} "$tmp/repo"
    mv -T "$tmp/repo" {path}
fi
cd {path}
test "$(git config --local --get remote.origin.url)" = {shlex.quote(url)}
test "$(git symbolic-ref --short HEAD)" = {shlex.quote(branch)}
git rev-parse --verify -q HEAD || test -z "$(git for-each-ref --count=1)"
"""
        result = await vm.commands.run(
            cmd,
            user="user",
            timeout=180,
            envs={
                "GIT_TERMINAL_PROMPT": "0",
                "GIT_CONFIG_NOSYSTEM": "1",
                "GIT_CONFIG_GLOBAL": "/dev/null",
                "GIT_CONFIG_COUNT": "1",
                "GIT_CONFIG_KEY_0": "http.https://github.com/.extraheader",
                "GIT_CONFIG_VALUE_0": f"Authorization: Basic {auth}",
                "GIT_LFS_SKIP_SMUDGE": "1",
            },
        )
        head = result.stdout.strip()
        if head and not re.fullmatch("[0-9a-f]{40,64}", head):
            raise RuntimeError("Unexpected checkout result")
        return head or None

    async def renew(self, sid: str) -> None:
        await AsyncSandbox.set_timeout(sid, TTL, api_key=self.key)

    async def pause(self, sid: str) -> None:
        await AsyncSandbox.pause(sid, api_key=self.key)

    async def resume(self, sid: str) -> None:
        vm = await AsyncSandbox.connect(sid, timeout=TTL, api_key=self.key)
        await vm.set_timeout(TTL)

    async def terminate(self, sid: str) -> None:
        with contextlib.suppress(SandboxNotFoundException):
            await AsyncSandbox.kill(sid, api_key=self.key)
