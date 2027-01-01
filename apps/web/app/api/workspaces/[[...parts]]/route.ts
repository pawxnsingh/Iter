import type { NextRequest } from "next/server";
import { sameOrigin, sessionCookie, signedRequest } from "../../../auth/server";

async function forward(
  request: NextRequest,
  context: RouteContext<"/api/workspaces/[[...parts]]">,
) {
  const { parts = [] } = await context.params;
  if (parts.length > 4 || parts.some((part) => !/^[a-z0-9-]{1,64}$/.test(part))) {
    return new Response(null, { status: 404 });
  }
  if (request.method !== "GET" && !sameOrigin(request)) {
    return new Response(null, { status: 403 });
  }
  const token = request.cookies.get(sessionCookie)?.value;
  if (!token) return new Response(null, { status: 401 });
  const path = ["/api/v1/workspaces", ...parts].join("/");
  const body = request.method === "GET" ? "" : await request.text();
  if (body.length > 8192) return new Response(null, { status: 413 });
  try {
    const result = await signedRequest(path, request.method, token, body);
    return new Response(result.body, {
      status: result.status,
      headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store" },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}

export { forward as GET, forward as POST, forward as PATCH, forward as DELETE };
