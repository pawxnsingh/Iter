"use client";

import { brandName } from "@iter/brand/identity";
import { playLogoCut } from "@iter/brand/logo/cut.mjs";
import "@iter/brand/identity.css";

export default function Brand({ href = "#top", className = "brand", symbol = false }) {
  return (
    <a
      className={className}
      href={href}
      aria-label={`${brandName} home`}
      onPointerEnter={symbol ? undefined : playLogoCut}
      onFocus={symbol ? undefined : playLogoCut}
    >
      <span className={symbol ? "iter-mark" : "iter-lockup"} aria-hidden="true" />
    </a>
  );
}
