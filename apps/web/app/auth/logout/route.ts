import type { NextRequest } from "next/server";
import {
  controlPlane,
  cookieOptions,
  redirectTo,
  sameOrigin,
  sessionCookie,
} from "../server";

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const token = request.cookies.get(sessionCookie)?.value;
  if (token) {
    const action = request.nextUrl.searchParams.get("all") === "1"
      ? "logout-all"
      : "logout";
    try {
      const result = await controlPlane({ action, token });
      // A session that already expired or was revoked can be cleared locally.
      if (!result.ok && result.status !== 401) return redirectTo("/login?error=logout");
    } catch {
      return redirectTo("/login?error=logout");
    }
  }
  const response = redirectTo("/login");
  response.cookies.set(sessionCookie, "", { ...cookieOptions, maxAge: 0 });
  return response;
}
