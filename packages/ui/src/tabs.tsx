"use client";

import type { ReactNode } from "react";
import { cx, focus } from "./styles";

export type SegmentedControlProps = {
  label: string;
  options: readonly { label: string; content?: ReactNode; iconOnly?: boolean }[];
  value: number;
  onValueChange: (index: number) => void;
  className?: string;
};

/** A group of mutually exclusive buttons for changing a view or preference. */
export function SegmentedControl({
  label, options, value, onValueChange, className,
}: SegmentedControlProps) {
  return (
    <div role="group" aria-label={label} className={className ?? "inline-flex gap-1 rounded-control bg-surface p-1"}>
      {options.map((option, index) => (
        <button
          key={option.label}
          type="button"
          aria-pressed={index === value}
          aria-label={option.iconOnly ? option.label : undefined}
          title={option.iconOnly ? option.label : undefined}
          className={cx(
            focus,
            !className && "min-h-control-height-sm rounded-compact px-2 text-label text-muted transition-colors duration-fast hover:text-foreground aria-pressed:bg-elevated aria-pressed:text-foreground",
          )}
          onClick={() => onValueChange(index)}
        >
          {option.content ?? option.label}
        </button>
      ))}
    </div>
  );
}
