// Slim application top bar with the product mark and a status indicator derived from the collectors.

import { CircleDashedIcon, CircleSlashIcon, GaugeIcon, TriangleAlertIcon } from "lucide-react";
import type { RunStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

/** "idle" means nothing has run yet, which is not a health claim either way. */
export type OverallStatus = RunStatus | "idle";

const STATUS_PILL: Record<
  OverallStatus,
  { label: string; description: string; dot: string; text: string; Icon: typeof GaugeIcon | null }
> = {
  ok: {
    label: "Live",
    description: "All collectors healthy on their last run",
    dot: "bg-success animate-pulse-dot",
    text: "text-ink-2",
    Icon: null,
  },
  partial: {
    label: "Degraded",
    description: "At least one collector is missing fields",
    dot: "bg-warning",
    text: "text-warning",
    Icon: TriangleAlertIcon,
  },
  failed: {
    label: "Failing",
    description: "At least one collector failed on its last run",
    dot: "bg-danger",
    text: "text-danger",
    Icon: CircleDashedIcon,
  },
  idle: {
    label: "Idle",
    description: "No collector has run yet",
    dot: "bg-ink-3",
    text: "text-ink-3",
    Icon: CircleSlashIcon,
  },
};

export function TopBar({ status = "idle" }: { status?: OverallStatus }) {
  const pill = STATUS_PILL[status];
  const Icon = pill.Icon;

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface-sunken/85 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[92rem] items-center gap-3 px-4 py-3 sm:px-6">
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-line-strong bg-accent-soft text-accent-solid"
        >
          <GaugeIcon className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="text-heading font-semibold tracking-tight text-ink">PriceWatch</p>
          <p className="hidden text-label uppercase text-ink-3 sm:block">Pricing and competitive intelligence</p>
        </div>

        {/* The dot never carries the meaning alone, the word next to it says the same thing. */}
        <p
          role="status"
          aria-label={`Collector status: ${pill.label}. ${pill.description}.`}
          title={pill.description}
          className="ml-auto flex items-center gap-2 rounded-full border border-line bg-surface-raised px-2.5 py-1"
        >
          <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", pill.dot)} />
          {Icon ? <Icon aria-hidden="true" className={cn("size-3.5 shrink-0", pill.text)} /> : null}
          <span className={cn("text-label font-semibold uppercase", pill.text)}>{pill.label}</span>
        </p>
      </div>
    </header>
  );
}
