import type { ComponentProps } from "react";
import { cx, focus } from "./styles";

export type ButtonLinkProps = ComponentProps<"a"> & {
  href: string;
  variant?: "primary" | "neutral";
  compact?: boolean;
};

const base = "inline-flex items-center justify-center whitespace-nowrap rounded-control text-label";
const primary = "bg-action text-action-label";

export function Button({ className, type = "button", ...props }: ComponentProps<"button">) {
  return (
    <button
      {...props}
      type={type}
      className={cx(
        base, primary, focus,
        "min-h-target-touch cursor-pointer gap-2 px-4 transition-colors duration-hover",
        "enabled:hover:bg-action-hover enabled:active:bg-action-pressed",
        "disabled:cursor-not-allowed disabled:bg-surface-disabled disabled:text-text-disabled",
        className,
      )}
    />
  );
}

/** Navigation action. Anchors keep normal browser link behavior. */
export function ButtonLink({
  variant = "primary", compact, className, ...props
}: ButtonLinkProps) {
  return (
    <a
      {...props}
      className={cx(
        base,
        "transition-opacity duration-hover hover:opacity-[.78] active:opacity-70",
        compact ? "min-h-8 px-3" : "min-h-control-height-md px-4",
        variant === "neutral"
          ? "bg-elevated text-foreground inset-ring inset-ring-divider"
          : primary,
        focus, className,
      )}
    />
  );
}
