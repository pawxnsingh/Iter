import { brandName } from "@iter/brand/identity";

export const documentProps = { lang: "en", "data-theme": "dark" };
export const siteMetadata = {
  title: `${brandName} — AI observability for engineering`,
  description: "Observe and optimize every token.",
  // Keep reference content out of search until the copy is approved.
  robots: { index: false, follow: false },
};
