import { documentProps, siteMetadata } from "@iter/landing/site";
import "@iter/brand/fonts.css";
import "./globals.css";

export const metadata = siteMetadata;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html {...documentProps}>
      <body>{children}</body>
    </html>
  );
}
