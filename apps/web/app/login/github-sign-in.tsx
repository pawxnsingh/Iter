"use client";

import { Button, GitHubMark } from "@iter/ui";
import { useEffect, useState } from "react";

export default function GitHubSignIn({ disabled }: { disabled: boolean }) {
  const [pending, setPending] = useState(false);

  useEffect(() => {
    // Back from GitHub may restore this form from the browser cache.
    const reset = () => setPending(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  return (
    <form method="post" action="/auth/github" onSubmit={() => setPending(true)}>
      <Button type="submit" disabled={disabled || pending} aria-busy={pending} className="w-full">
        {pending ? (
          <span className="iter-mark" data-iter-cut="loop" aria-hidden="true" />
        ) : (
          <GitHubMark />
        )}
        {pending ? "Opening GitHub…" : "Continue with GitHub"}
      </Button>
    </form>
  );
}
