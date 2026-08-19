// Segmented control for switching between each tracked source and the side by side compare view.

"use client";

import { ColumnsIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SwitcherOption {
  value: string;
  label: string;
}

export function SourceSwitcher({
  options,
  value,
  onChange,
}: {
  options: SwitcherOption[];
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Select a source to view"
      className="inline-flex flex-wrap gap-1 rounded-xl border border-line bg-surface-sunken p-1"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={active}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-body font-medium transition-colors",
              active
                ? "bg-accent-soft text-accent-strong shadow-card"
                : "text-ink-3 hover:bg-surface-hover hover:text-ink-2",
            )}
          >
            {option.value === "compare" ? <ColumnsIcon aria-hidden="true" className="size-3.5" /> : null}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
