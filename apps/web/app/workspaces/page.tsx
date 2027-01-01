import "@iter/brand/identity.css";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { sessionCookie, signedRequest } from "../auth/server";
import Console from "./console";

export const metadata = { title: "Workspaces · Iter" };

async function WorkspaceDirectory() {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) redirect("/login");
  const response = await signedRequest("/api/v1/workspaces", "GET", token).catch(() => null);
  if (response?.status === 401) redirect("/login");
  if (!response?.ok) {
    return <p className="m-auto p-8">Workspaces are unavailable. Check API and database readiness, then reload.</p>;
  }
  return <Console initial={await response.json()} />;
}

export default function Workspaces() {
  return <Suspense fallback={<p className="m-auto p-8">Loading workspaces…</p>}>
    <WorkspaceDirectory />
  </Suspense>;
}
