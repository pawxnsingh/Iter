import { brandName } from "@iter/brand/identity";

export const documentProps = { lang: "en", "data-theme": "dark" };
export const siteMetadata = {
  title: `${brandName} — AI coding and code review`,
  description: "Connect GitHub repositories to Iter to work with coding and review agents in cloud workspaces.",
  // Keep reference content out of search until the copy is approved.
  robots: { index: false, follow: false },
};
