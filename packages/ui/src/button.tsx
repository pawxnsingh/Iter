import type { ComponentProps } from "react";
import { cx, focus } from "./styles";

export type ButtonLinkProps = ComponentProps<"a"> & {
  href: string;
  variant?: "primary" | "neutral";
  compact?: boolean;
};

/** Navigation action. Anchors keep normal browser link behavior. */
export function ButtonLink({
  variant = "primary", compact, className, ...props
}: ButtonLinkProps) {
  return (
    <a
      {...props}
      className={cx(
        "inline-flex items-center justify-center whitespace-nowrap rounded-control text-label",
        "transition-opacity duration-hover hover:opacity-[.78] active:opacity-70",
        compact ? "min-h-8 px-3" : "min-h-control-height-md px-4",
        variant === "neutral"
          ? "bg-elevated text-foreground inset-ring inset-ring-divider"
          : "bg-action text-action-label",
        focus, className,
      )}
    />
  );
}
