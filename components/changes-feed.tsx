// Changes feed: a timeline of what the last collect added, removed or changed.

"use client";

import { ArrowRightIcon, CheckCircle2Icon, MinusCircleIcon, PlusCircleIcon, PencilLineIcon } from "lucide-react";
import { Panel, PanelEmpty } from "@/components/panel";
import type { DiffResult } from "@/lib/diff";
import { LABEL_FIELDS, fieldOf } from "@/lib/format";
import { cn } from "@/lib/utils";

function Entry({
  tone,
  icon,
  title,
  children,
}: {
  tone: "success" | "danger" | "accent";
  icon: React.ReactNode;
  title: string;
  children?: React.ReactNode;
}) {
  const ring =
    tone === "success"
      ? "border-success/35 bg-success-soft text-success"
      : tone === "danger"
        ? "border-danger/40 bg-danger-soft text-danger"
        : "border-accent-solid/35 bg-accent-soft text-accent-solid";

  return (
    <li className="relative flex gap-3 pb-4 last:pb-0">
      {/* Timeline rail, hidden on the final entry by the last:hidden below. */}
      <span aria-hidden="true" className="absolute left-[0.6875rem] top-7 bottom-0 w-px bg-line last:hidden" />
      <span className={cn("relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border", ring)}>
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-body font-medium text-ink">{title}</p>
        {children}
      </div>
    </li>
  );
}

export function ChangesFeed({
  diff,
  sourceName,
  hasSnapshot,
  delayMs = 0,
}: {
  diff: DiffResult | null;
  sourceName: string;
  /** Distinguishes "never collected" from "collected once", the two look identical in the diff alone. */
  hasSnapshot: boolean;
  delayMs?: number;
}) {
  const total = diff ? diff.added.length + diff.removed.length + diff.changed.length : 0;

  return (
    <Panel
      eyebrow="Changes"
      title="Since the last run"
      description={diff && total > 0 ? `${total} change${total === 1 ? "" : "s"} detected` : undefined}
      delayMs={delayMs}
    >
      {diff === null ? (
        <PanelEmpty
          icon={<PlusCircleIcon aria-hidden="true" className="size-6" />}
          title={hasSnapshot ? "Baseline only" : "Nothing collected yet"}
          hint={
            hasSnapshot
              ? `The first ${sourceName} snapshot is the baseline. Run a second collect to start comparing.`
              : `Press Refresh to run the ${sourceName} collector. The first run records a baseline, the second starts reporting changes.`
          }
        />
      ) : total === 0 ? (
        <div className="flex items-center gap-3 rounded-lg border border-success/30 bg-success-soft px-4 py-4">
          <CheckCircle2Icon aria-hidden="true" className="size-5 shrink-0 text-success" />
          <div>
            <p className="text-body font-medium text-ink">No changes since last run</p>
            <p className="text-body text-ink-2">No new or dropped headlines, and every tracked story still matches.</p>
          </div>
        </div>
      ) : (
        <ol className="space-y-0">
          {diff.changed.map((row) => (
            <Entry
              key={`changed-${row.key}`}
              tone="accent"
              icon={<PencilLineIcon aria-hidden="true" className="size-3.5" />}
              title={`${row.key} changed`}
            >
              <ul className="mt-1.5 space-y-1.5">
                {row.changes.map((change) => (
                  <li key={change.field} className="flex flex-wrap items-center gap-2">
                    <span className="text-label font-semibold uppercase text-ink-3">{change.field}</span>
                    <span className="tnum font-mono text-data text-ink-3 line-through decoration-danger/70">
                      {change.from}
                    </span>
                    <ArrowRightIcon aria-hidden="true" className="size-3.5 text-ink-3" />
                    <span className="tnum rounded-md bg-accent-soft px-1.5 py-0.5 font-mono text-data font-medium text-accent-strong">
                      {change.to}
                    </span>
                  </li>
                ))}
              </ul>
            </Entry>
          ))}

          {diff.added.map((row) => (
            <Entry
              key={`added-${row.key}`}
              tone="success"
              icon={<PlusCircleIcon aria-hidden="true" className="size-3.5" />}
              title={`${row.key || fieldOf(row, LABEL_FIELDS) || "unnamed"} added`}
            >
              <p className="text-body text-ink-3">New headline appeared in this snapshot.</p>
            </Entry>
          ))}

          {diff.removed.map((row) => (
            <Entry
              key={`removed-${row.key}`}
              tone="danger"
              icon={<MinusCircleIcon aria-hidden="true" className="size-3.5" />}
              title={`${row.key || fieldOf(row, LABEL_FIELDS) || "unnamed"} removed`}
            >
              <p className="text-body text-ink-3">Present in the previous snapshot, absent now.</p>
            </Entry>
          ))}
        </ol>
      )}

      {diff && diff.skippedRowCount > 0 ? (
        <p className="mt-4 rounded-lg border border-warning/35 bg-warning-soft px-3 py-2 text-body text-warning">
          <span className="tnum font-mono font-semibold">{diff.skippedRowCount}</span> row
          {diff.skippedRowCount === 1 ? "" : "s"} had no stable key and could not be tracked.
        </p>
      ) : null}
    </Panel>
  );
}
