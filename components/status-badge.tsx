// Run status badge. Status is always carried by an icon and a word, never by colour alone.

import { CheckCircle2Icon, CircleDashedIcon, CircleSlashIcon, XCircleIcon } from "lucide-react";
import type { RunStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<RunStatus | "none", { label: string; className: string; Icon: typeof CheckCircle2Icon }> = {
  ok: {
    label: "Healthy",
    className: "border-success/35 bg-success-soft text-success",
    Icon: CheckCircle2Icon,
  },
  partial: {
    label: "Degraded",
    className: "border-warning/35 bg-warning-soft text-warning",
    Icon: CircleDashedIcon,
  },
  failed: {
    label: "Failed",
    className: "border-danger/40 bg-danger-soft text-danger",
    Icon: XCircleIcon,
  },
  none: {
    label: "Never run",
    className: "border-line-strong bg-surface-raised-2 text-ink-3",
    Icon: CircleSlashIcon,
  },
};

export function StatusBadge({ status, className }: { status: RunStatus | null; className?: string }) {
  const { label, className: tone, Icon } = STATUS_STYLES[status ?? "none"];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-label font-semibold uppercase",
        tone,
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {label}
    </span>
  );
}
