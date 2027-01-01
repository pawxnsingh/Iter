import "server-only";

import { createHash, createHmac } from "node:crypto";
import { io } from "next/cache";
import { NextResponse } from "next/server";

function origin(value: string): string {
  const url = new URL(value);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    url.origin !== value ||
    (url.protocol !== "https:" && !(local && url.protocol === "http:"))
  ) {
    throw new Error("Expected an HTTPS origin or an HTTP loopback origin");
  }
  return url.origin;
}

export const appOrigin = origin(process.env.AUTH_APP_ORIGIN || "http://localhost:3000");
const apiOrigin = origin(process.env.AUTH_API_ORIGIN || "http://127.0.0.1:8000");
const secure = appOrigin.startsWith("https:");
const prefix = secure ? "__Host-iter_" : "iter_";
export const sessionCookie = prefix + "session";
export const flowCookie = prefix + "github";
export const callbackURL = appOrigin + "/auth/github/callback";
export const cookieOptions = {
  path: "/",
  httpOnly: true,
  sameSite: "lax",
  secure,
} as const;

export function redirectTo(url: string) {
  return NextResponse.redirect(new URL(url, appOrigin), {
    status: 303,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}

export function sameOrigin(request: Request) {
  return request.headers.get("origin") === appOrigin;
}

export function configured() {
  return !!process.env.AUTH_GITHUB_CLIENT_ID &&
    (process.env.AUTH_WEB_SECRET?.length ?? 0) >= 32;
}

type AuthRequest =
  | { action: "github/callback"; code: string; verifier: string }
  | { action: "me" | "logout" | "logout-all"; token: string };

export async function controlPlane(request: AuthRequest): Promise<Response> {
  const path = "/api/v1/auth/" + request.action;
  const method = request.action === "me" ? "GET" : "POST";
  const body = request.action === "github/callback"
    ? JSON.stringify({
        code: request.code,
        code_verifier: request.verifier,
        redirect_uri: callbackURL,
      })
    : "";
  return signedRequest(path, method, "token" in request ? request.token : "", body);
}

export async function signedRequest(path: string, method: string, token: string, body = "") {
  const key = process.env.AUTH_WEB_SECRET;
  if (!key || key.length < 32) throw new Error("Missing AUTH_WEB_SECRET");

  // Create the short-lived signature when the request runs.
  await io();
  const timestamp = String(Math.floor(Date.now() / 1000));
  const digest = token ? createHash("sha256").update(token).digest("hex") : "";
  // Keep the framing in sync with api/auth/dependencies.py. Never forward
  // browser-supplied identity or signature headers.
  const signature = createHmac("sha256", key)
    .update([timestamp, method, path, digest, body].join("\n"))
    .digest("hex");

  return fetch(apiOrigin + path, {
    method,
    body: body || undefined,
    headers: {
      "Content-Type": "application/json",
      "X-Iter-Time": timestamp,
      "X-Iter-Session": digest,
      "X-Iter-Signature": signature,
    },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(25_000),
  });
}
