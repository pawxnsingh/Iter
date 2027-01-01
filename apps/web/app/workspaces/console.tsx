"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import styles from "./workspace.module.css";

type Role = "owner" | "admin" | "member" | "viewer";
type Workspace = { id: string; name: string; personal: boolean; role: Role };
type Directory = { username: string; app_slug?: string; workspaces: Workspace[] };
type Installation = { id: string; account: string };
type Details = Workspace & {
  members: { id: string; username: string; role: Role }[];
  invitations: { id: string; expires_at: string; role: Role }[];
  teams: { id: string; name: string; members: string[] }[];
  installations: Installation[];
};
type Repo = { id: string; name: string; branch: string };
type Phase = "queued" | "provisioning" | "reconciling" | "ready" | "pausing" |
  "paused" | "resuming" | "stopping" | "cancelled" | "terminated" | "failed";
type Session = { id: string; title: string; status: Phase; created_at: string };
const terminal = new Set<Phase>(["cancelled", "terminated", "failed"]);
type History = Session & {
  history: { reason: string; at: string; status: string }[];
  checkouts: {id: string; path: string | null; branch: string; head: string | null}[];
  dispatch: {status: string; attempts: number; message: string | null} | null;
};

const messages: Record<number, string> = {
  401: "Your authorization expired. Sign in again to reconnect GitHub.",
  403: "Permission denied. Check your workspace role and GitHub access.",
  404: "This item is unavailable or the invitation has expired.",
  409: "This request conflicts with a recent change. Refresh and try again.",
  422: "Check your selection and the required fields.",
  429: "GitHub rate limit reached. Please try again later.",
  502: "GitHub could not complete this request.",
  503: "Service unavailable. Check the API, database and GitHub App configuration.",
};

function api<T = void>(path: string, method?: string, data?: object): Promise<T>;
async function api(path: string, method = "GET", data?: object): Promise<unknown> {
  const response = await fetch("/api/workspaces" + path, {
    method, cache: "no-store", headers: { "Content-Type": "application/json" },
    body: data && JSON.stringify(data),
  });
  if (!response.ok) throw new Error(messages[response.status] ?? "Request failed. Please retry.");
  return response.status === 204 ? undefined : response.json();
}

function input(event: FormEvent<HTMLFormElement>, name: string) {
  return String(new FormData(event.currentTarget).get(name) ?? "").trim();
}

function date(value: string) {
  return new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export default function Console({ initial }: { initial: Directory }) {
  const [directory, setDirectory] = useState(initial);
  const [id, setId] = useState(initial.workspaces[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  async function run(task: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try { await task(); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to complete this action."); }
    finally { lock.current = false; setBusy(false); }
  }
  async function refresh(next: string) {
    setDirectory(await api<Directory>(""));
    setId(next);
  }

  return <div className={styles.shell}>
    <header className={styles.top}>
      <Link href="/" aria-label="Iter home"><span className="iter-lockup" /></Link>
      <Link href="/login">@{directory.username} ↗</Link>
    </header>
    <div className={styles.layout}>
      <aside>
        <h2>Workspaces</h2>
        <nav>{directory.workspaces.map(w =>
          <button key={w.id} disabled={busy} aria-pressed={id === w.id}
            onClick={() => { setId(w.id); setError(""); }}>
            {w.name}<small>{w.personal ? "Personal" : w.role}</small>
          </button>)}</nav>
        <form onSubmit={e => {
          e.preventDefault();
          const form = e.currentTarget;
          const name = input(e, "name");
          void run(async () => {
            const w = await api<{ id: string }>("", "POST", { name });
            await refresh(w.id);
            form.reset();
          });
        }}>
          <label>New organization<input name="name" placeholder="Organization name" maxLength={80} required /></label>
          <button disabled={busy}>Create organization</button>
        </form>
        <form onSubmit={e => {
          e.preventDefault();
          const form = e.currentTarget;
          const code = input(e, "code");
          void run(async () => {
            const [wid, token] = code.split(".");
            if (!/^[a-f0-9-]{36}$/.test(wid) || !token) throw new Error("Enter a valid invitation code.");
            await api("/" + wid + "/join", "POST", { token });
            await refresh(wid);
            form.reset();
          });
        }}>
          <label>Join an organization<input name="code" autoComplete="off" placeholder="Invitation code" required /></label>
          <button disabled={busy}>Join workspace</button>
        </form>
      </aside>
      <main>
        {error && <div className={styles.notice} role="alert">{error} <Link href="/login">Account ↗</Link></div>}
        {busy && <p role="status">Working…</p>}
        {id && <WorkspaceView key={id} id={id} run={run} refresh={refresh} busy={busy} slug={directory.app_slug} />}
      </main>
    </div>
  </div>;
}

function WorkspaceView({ id, run, refresh, busy, slug }: {
  id: string; run: (task: () => Promise<void>) => Promise<void>;
  refresh: (id: string) => Promise<void>; busy: boolean; slug?: string;
}) {
  const base = "/" + id;
  const [info, setInfo] = useState<Details>();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [history, setHistory] = useState<History>();
  const [repos, setRepos] = useState<Repo[]>();
  const [available, setAvailable] = useState<Installation[]>();
  const [invite, setInvite] = useState("");
  const [tab, setTab] = useState("Sessions");
  const [failure, setFailure] = useState("");
  const request = useRef({ data: "", id: "" });

  async function reload() {
    const [details, items] = await Promise.all([
      api<Details>(base), api<Session[]>(base + "/sessions"),
    ]);
    setInfo(details);
    setSessions(items);
  }

  useEffect(() => {
    let alive = true;
    Promise.all([api<Details>(base), api<Session[]>(base + "/sessions")])
      .then(([details, items]) => { if (alive) { setInfo(details); setSessions(items); } })
      .catch(e => { if (alive) setFailure(e.message); });
    return () => { alive = false; };
  }, [base]);

  const selected = history?.id;
  useEffect(() => {
    if (tab !== "Sessions" || busy) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const [items, detail] = await Promise.all([
          api<Session[]>(base + "/sessions"),
          selected ? api<History>(base + "/sessions/" + selected) : undefined,
        ]);
        if (!alive) return;
        setSessions(items);
        if (detail) setHistory(detail);
        setFailure("");
      } catch (error) {
        if (alive) setFailure(error instanceof Error ? error.message : "Unable to refresh sessions.");
      } finally {
        if (alive) timer = setTimeout(poll, document.hidden ? 15000 : 4000);
      }
    }
    timer = setTimeout(poll, 3000);
    return () => { alive = false; clearTimeout(timer); };
  }, [base, busy, selected, tab]);

  if (!info) return <p>{failure || "Opening workspace…"}</p>;
  const manager = info.role === "owner" || info.role === "admin";
  const writer = info.role !== "viewer";
  const mutate = (path: string, method: string, data?: object) => run(async () => {
    await api(base + path, method, data);
    if (path.startsWith("/installations")) { setRepos(undefined); setAvailable(undefined); }
    if (path.startsWith("/invitations")) setInvite("");
    if (!path) await refresh(id);
    await reload();
    setHistory(undefined);
  });
  const sync = () => run(async () => {
    setRepos(undefined);
    setRepos(await api<Repo[]>(base + "/repositories/sync", "POST"));
  });
  const inspect = async (sid: string) => setHistory(await api<History>(base + "/sessions/" + sid));

  const command = (sid: string, action: "pause" | "resume" | "cancel") => run(async () => {
    await api(base + "/sessions/" + sid + "/" + action, "POST");
    await reload();
    await inspect(sid);
  });

  return <>
    <h1>{info.name}</h1>
    <div className={styles.tabs}>
      {["Sessions", "GitHub", "People", "Settings"].map(t =>
        <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}
    </div>
    <fieldset disabled={busy}>
      {tab === "Sessions" && <>
        {writer && <section>
          <h2>New session</h2>
          {!info.installations.length ? <>
            <p>Connect a GitHub installation to select repositories.</p>
            <button onClick={() => setTab("GitHub")}>Go to GitHub settings</button>
          </> : <>
            <button onClick={sync}>{repos ? "Refresh repositories" : "Load repositories"}</button>
            {repos?.length === 0 && <p>No accessible repositories. Check the installation selection on GitHub.</p>}
            {!!repos?.length && <form onSubmit={e => {
              e.preventDefault();
              const form = e.currentTarget;
              const data = { title: input(e, "title"), repositories: new FormData(form).getAll("repos") };
              void run(async () => {
                if (!data.repositories.length || data.repositories.length > 20) throw new Error("Select 1–20 repositories.");
                const fingerprint = JSON.stringify(data);
                if (request.current.data !== fingerprint) request.current = { data: fingerprint, id: crypto.randomUUID() };
                const created = await api<{ id: string }>(base + "/sessions", "POST", { ...data, request_id: request.current.id });
                request.current.data = "";
                form.reset();
                await reload();
                await inspect(created.id);
              });
            }}>
              <label>Session name<input name="title" required maxLength={120} placeholder="Describe the work" /></label>
              <div className={styles.repos}>{repos.map(r => <label key={r.id}>
                <input name="repos" type="checkbox" value={r.id} />{r.name}<small>{r.branch}</small>
              </label>)}</div>
              <button className={styles.primary}>Create session</button>
            </form>}
          </>}
        </section>}
        <section>
          <h2>Your sessions</h2>
          <p>Choose a session to see its checkout and activity. Status updates automatically.</p>
          {failure && <p role="alert" className={styles.notice}>{failure}</p>}
          {!sessions.length && <p>No sessions yet.</p>}
          {sessions.map(s => <div className={styles.row} key={s.id}>
            <button aria-pressed={selected === s.id} onClick={() => run(() => inspect(s.id))}>{s.title}</button>
            <small>{date(s.created_at)}</small><span>{s.status}</span>
          </div>)}
        </section>
        {history && <section>
          <h2>{history.title}</h2>
          <p role="status">{history.status} · {history.checkouts.length} {history.checkouts.length === 1 ? "repository" : "repositories"}</p>
          {history.status === "queued" && <p>{history.dispatch?.message ||
            (history.dispatch?.status === "started" ? "Waiting for capacity and worker availability." : "Waiting for the workflow dispatcher.")}</p>}
          {history.status === "reconciling" && <p>Checking whether the original sandbox started. A second sandbox will not be created.</p>}
          {history.status === "stopping" && <p>Waiting for confirmation that the sandbox is gone.</p>}
          {history.status === "ready" && <p>The sandbox is ready. Idle sessions pause automatically.</p>}
          {history.checkouts.map(r => <div className={styles.checkout} key={r.id}>
            <strong>{repos?.find(repo => repo.id === r.id)?.name ?? r.path ?? "Selected repository"}</strong>
            <small>{r.branch}{r.head ? " · " + r.head.slice(0, 10) : ""}</small>
            {r.path && <code>{r.path}</code>}
          </div>)}
          {!terminal.has(history.status) && history.status !== "stopping" && <div className={styles.actions}>
            {writer && history.status === "ready" && <button onClick={() => command(history.id, "pause")}>Pause sandbox</button>}
            {writer && history.status === "paused" && <button className={styles.primary} onClick={() => command(history.id, "resume")}>Resume sandbox</button>}
            <button onClick={() => {
              if (history.status === "queued" || confirm("Terminate this sandbox and discard its local files? The session history will remain.")) {
                void command(history.id, "cancel");
              }
            }}>{history.status === "queued" ? "Cancel session" : "Terminate sandbox"}</button>
          </div>}
          <h3>Activity</h3>
          {history.history.map((h, index) => <div className={styles.row} key={index}>{h.reason}<small>{date(h.at)}</small></div>)}
        </section>}
      </>}
      {tab === "GitHub" && <section>
        <h2>GitHub installations</h2>
        {info.installations.map(app => <div className={styles.row} key={app.id}>
          <span>@{app.account}</span>
          {manager && <button onClick={() => {
            if (confirm("Disconnect this installation and stop its active and queued sessions?")) void mutate("/installations/" + app.id, "DELETE");
          }}>Disconnect</button>}
        </div>)}
        {manager ? <>
          <p>Install Iter on GitHub, then find the installation and connect it to this workspace.</p>
          {slug && <a className={styles.link} href={"https://github.com/apps/" + slug + "/installations/new"} target="_blank" rel="noreferrer">Install GitHub App ↗</a>}
          <button onClick={() => run(async () => setAvailable(await api<Installation[]>(base + "/installations")))}>Find installations</button>
          {available && !available.length && <p>No available installations.</p>}
          {available?.filter(a => !info.installations.some(i => i.id === a.id)).map(a =>
            <div className={styles.row} key={a.id}>@{a.account}<button onClick={() => mutate("/installations/" + a.id, "POST")}>Connect</button></div>)}
        </> : <p>Workspace owners and admins manage installations.</p>}
      </section>}
      {tab === "People" && <>
        <section>
          <h2>Members</h2>
          {info.members.map(m => <div className={styles.row} key={m.id}>
            <span>@{m.username}</span>
            {manager && m.role !== "owner" && (m.role !== "admin" || info.role === "owner") ?
              <select aria-label={"Role for " + m.username} value={m.role} onChange={e => {
                const role=e.target.value;
                if ((role === "remove" || role === "viewer") && !confirm("This will stop their active and queued sessions. Continue?")) return;
                void mutate("/members/" + m.id,"PATCH",{role});
              }}>
                {info.role === "owner" && <option value="admin">Admin</option>}
                <option value="member">Member</option><option value="viewer">Viewer</option><option value="remove">Remove</option>
              </select> : <small>{m.role}</small>}
          </div>)}
          {manager && !info.personal && <>
            <form onSubmit={e => {
              e.preventDefault();
              const role=input(e,"role");
              void run(async () => {
                const created=await api<{token:string}>(base+"/invitations","POST",{role});
                setInvite(id + "." + created.token);
                await reload();
              });
            }}>
              <select aria-label="Invite role" name="role"><option value="member">Member</option><option value="viewer">Viewer</option></select>
              <button>Create invitation</button>
            </form>
            {invite && <label>Share privately · one use · 48 hours<input readOnly value={invite} onFocus={e => e.target.select()} /></label>}
            {info.invitations.map(i => <div key={i.id} className={styles.row}>
              <small>{i.role} · expires {date(i.expires_at)}</small>
              <button onClick={() => mutate("/invitations/" + i.id,"DELETE")}>Revoke</button>
            </div>)}
          </>}
        </section>
        {!info.personal && <section>
          <h2>Teams</h2>
          {manager && <form onSubmit={e => {
            e.preventDefault();
            void mutate("/teams","POST",{name:input(e,"name")});
          }}><input name="name" aria-label="Team name" placeholder="Team name" required maxLength={80}/><button>Create team</button></form>}
          {info.teams.map(t => <div key={t.id} className={styles.team}>
            <div className={styles.row}><strong>{t.name}</strong>
              {manager && <button onClick={() => {if(confirm("Delete this team?")) void mutate("/teams/"+t.id,"DELETE");}}>Delete team</button>}
            </div>
            {info.members.filter(m => manager || t.members.includes(m.id)).map(m =>
              <label key={m.id}><input type="checkbox" checked={t.members.includes(m.id)} disabled={!manager}
                onChange={e => mutate("/teams/"+t.id,"PATCH",{user_id:m.id, add:e.target.checked})} /> @{m.username}</label>)}
          </div>)}
        </section>}
      </>}
      {tab === "Settings" && <section>
        <h2>Workspace settings</h2>
        <p>{info.personal ? "Personal workspace" : "Organization"} · {info.role}</p>
        {manager && <form onSubmit={e => {
          e.preventDefault();
          void mutate("", "PATCH", { name: input(e,"name") });
        }}><label>Workspace name<input name="name" required maxLength={80} defaultValue={info.name}/></label><button>Save changes</button></form>}
      </section>}
    </fieldset>
  </>;
}
