import type { NextRequest } from "next/server";
import {
  controlPlane,
  cookieOptions,
  flowCookie,
  redirectTo,
  sessionCookie,
} from "../../server";

function finish(path: string) {
  const response = redirectTo(path);
  response.cookies.set(flowCookie, "", { ...cookieOptions, maxAge: 0 });
  return response;
}

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const flow = request.cookies.get(flowCookie)?.value;
  const [state, verifier] = flow?.split(".") ?? [];
  if (
    !state || !verifier ||
    query.getAll("state").length !== 1 ||
    query.get("state") !== state
  ) {
    return finish("/login?error=expired");
  }
  if (query.get("error") === "access_denied") return finish("/login?error=denied");
  const code = query.get("code");
  if (!code || query.has("error") || query.getAll("code").length !== 1) {
    return finish("/login?error=failed");
  }

  try {
    const result = await controlPlane({ action: "github/callback", code, verifier });
    if (result.status === 503) return finish("/login?error=unavailable");
    if (!result.ok) return finish("/login?error=failed");
    const { token, expires_at } = await result.json();
    if (typeof token !== "string" || !Number.isFinite(Date.parse(expires_at))) {
      return finish("/login?error=failed");
    }
    const response = finish("/workspaces");
    response.cookies.set(sessionCookie, token, {
      ...cookieOptions,
      expires: new Date(expires_at),
    });
    return response;
  } catch {
    return finish("/login?error=failed");
  }
}
