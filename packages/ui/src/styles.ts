export function cx(...values: (string | undefined | false)[]) {
  return values.filter(Boolean).join(" ");
}

export const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-[var(--iter-focus-offset)] focus-visible:outline-focus-ring";
