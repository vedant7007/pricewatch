// Shared panel shell plus the three mandatory panel states: loading skeleton, empty and error.

import type { ReactNode } from "react";
import { AlertTriangleIcon, RotateCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface PanelProps {
  title: string;
  /** Small uppercase label above the title, used to group panels at a glance. */
  eyebrow?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Entrance stagger in milliseconds, ignored when the user prefers reduced motion. */
  delayMs?: number;
}

export function Panel({ title, eyebrow, description, action, children, className, delayMs = 0 }: PanelProps) {
  // min-w-0 below is load bearing: a grid or flex item defaults to min-width auto, so the
  // wide pricing table would stretch its column and push the whole page into overflow.
  return (
    <section
      aria-label={title}
      className={cn("panel-surface rise-in flex min-w-0 flex-col rounded-xl", className)}
      style={{ animationDelay: `${delayMs}ms` }}
    >
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
        <div className="min-w-0">
          {eyebrow ? (
            <p className="text-label font-medium uppercase text-ink-3">{eyebrow}</p>
          ) : null}
          <h2 className="text-heading font-semibold text-ink">{title}</h2>
          {description ? <p className="mt-0.5 text-body text-ink-3">{description}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </header>
      <div className="min-w-0 flex-1 p-4 sm:p-5">{children}</div>
    </section>
  );
}

/** Themed skeleton block. Loading always uses these, never a spinner. */
export function PanelSkeleton({ lines = 4, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn("space-y-2.5", className)} role="status" aria-label="Loading">
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton
          key={index}
          className="h-8 w-full bg-surface-raised-2"
          style={{ opacity: 1 - index * 0.14 }}
        />
      ))}
      <span className="sr-only">Loading</span>
    </div>
  );
}

export function PanelEmpty({
  title,
  hint,
  action,
  icon,
}: {
  title: string;
  hint: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line-strong px-4 py-10 text-center">
      {icon ? <div className="text-ink-3">{icon}</div> : null}
      <p className="text-body font-medium text-ink-2">{title}</p>
      <p className="max-w-sm text-body text-ink-3">{hint}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function PanelError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-lg border border-danger/40 bg-danger-soft px-4 py-4 sm:flex-row sm:items-start sm:justify-between"
    >
      <div className="flex min-w-0 gap-2.5">
        <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-danger" />
        <div className="min-w-0">
          <p className="text-body font-medium text-ink">Something went wrong</p>
          <p className="mt-0.5 break-words text-body text-ink-2">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry} className="shrink-0 self-start">
          <RotateCwIcon aria-hidden="true" />
          Retry
        </Button>
      ) : null}
    </div>
  );
}
