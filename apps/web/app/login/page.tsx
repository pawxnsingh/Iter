import { brandName } from "@iter/brand/identity";
import Brand from "@iter/landing/brand";
import Loading from "@iter/landing/loading";
import { cookies } from "next/headers";
import Image from "next/image";
import { ButtonLink, ThemeSwitch } from "@iter/ui";
import Link from "next/link";
import { Suspense } from "react";
import { configured, controlPlane, sessionCookie } from "../auth/server";
import mountain from "../../../../generated_images/exec-de5304d5-64b2-4c22-9ce6-c3ef758b7613.png";
import GitHubSignIn from "./github-sign-in";
import styles from "./login.module.css";

export const metadata = { title: `Sign in · ${brandName}` };

const errors = new Map([
  ["denied", "GitHub authorization was cancelled."],
  ["expired", "This sign-in link expired. Start again from this browser."],
  ["unavailable", "Sign-in is unavailable. Check the API and GitHub App configuration."],
  ["failed", "GitHub sign-in failed. Please try again."],
  ["logout", "We couldn't confirm sign-out. Please try again."],
  ["config", "GitHub sign-in hasn't been configured yet."],
]);

type Account = { username: string; display_name: string | null };

async function readAccount(): Promise<Account | null> {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return null;
  const result = await controlPlane({ action: "me", token });
  if (result.status === 401) return null;
  if (!result.ok) throw new Error("Session lookup unavailable");
  return result.json();
}

async function Session({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  let account: Account | null;
  try {
    account = await readAccount();
  } catch {
    return (
      <>
        <h1 className="text-heading">Couldn’t check your session</h1>
        <p className="text-muted">Your session may still be active.</p>
        <ButtonLink href="/login" className="min-h-target-touch w-full">Try again</ButtonLink>
      </>
    );
  }

  const ready = configured();
  const message = !ready && !account
    ? errors.get("config")
    : typeof error === "string" && errors.get(error);
  return (
    <>
      <div className="space-y-2">
        <h1 className="text-heading xl:text-display-small">
          {account ? "You’re signed in" : `Welcome to ${brandName}`}
        </h1>
        <p className="wrap-break-word text-muted">
          {account
            ? [account.display_name, "@" + account.username].filter(Boolean).join(" · ")
            : "Sign in or create an account to get started."}
        </p>
      </div>
      {message && <p role="alert" className="rounded-control bg-critical-bg px-4 py-3 text-critical">{message}</p>}
      {account ? (
        <form method="post" action="/auth/logout" className="space-y-3">
          <ButtonLink href="/workspaces" className="min-h-target-touch w-full">Open workspaces</ButtonLink>
          <button className="min-h-target-touch w-full cursor-pointer">Sign out</button>
          <button formAction="/auth/logout?all=1" className="min-h-target-touch w-full cursor-pointer text-muted hover:text-foreground">
            Sign out on all devices
          </button>
        </form>
      ) : (
        <GitHubSignIn disabled={!ready} />
      )}
    </>
  );
}

export default function Login(props: PageProps<"/login">) {
  return (
    <main className={`${styles.page} text-body`}>
      <section className={styles.panel}>
        <Brand href="/" className="inline-flex min-h-target-touch items-center justify-self-start self-end text-subheading" />
        <div className={styles.content}>
          <Suspense fallback={<Loading className="text-heading" label="Checking your session" />}>
            <Session {...props} />
          </Suspense>
        </div>
        <div className={styles.footer}>
          <Link href="/" className="inline-flex min-h-target-touch items-center gap-2 text-caption text-muted hover:text-foreground">
            <svg aria-hidden="true" className="size-icon-sm" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 10H4m5-5-5 5 5 5" />
            </svg>
            Back to home
          </Link>
          <ThemeSwitch />
        </div>
      </section>
      <div className={styles.art} aria-hidden="true">
        <Image
          src={mountain}
          alt=""
          fill
          sizes="(max-width: 48rem) 100vw, 56vw"
          className={styles.mountain}
          placeholder="blur"
          loading="eager"
        />
      </div>
    </main>
  );
}
