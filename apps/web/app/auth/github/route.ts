import { createHash, randomBytes } from "node:crypto";
import {
  callbackURL,
  configured,
  cookieOptions,
  flowCookie,
  redirectTo,
  sameOrigin,
} from "../server";

export function POST(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const clientId = process.env.AUTH_GITHUB_CLIENT_ID;
  if (!configured() || !clientId) return redirectTo("/login?error=config");

  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const url = new URL("https://github.com/login/oauth/authorize");
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: callbackURL,
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  }).toString();

  const response = redirectTo(url.href);
  response.cookies.set(flowCookie, state + "." + verifier, {
    ...cookieOptions,
    maxAge: 600,
  });
  return response;
}
