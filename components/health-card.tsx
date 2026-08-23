// Collector Health card: the reliability and self healing story for one source.

"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRightIcon,
  HeartPulseIcon,
  Loader2Icon,
  RotateCwIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { Panel, PanelEmpty } from "@/components/panel";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { absoluteTime, relativeTime } from "@/lib/format";
import type { SourceSummary } from "@/app/api/sources/route";
import { cn } from "@/lib/utils";

/**
 * Eases a number towards its target so coverage changes read as movement, not a jump.
 *
 * Known quirk: requestAnimationFrame does not advance in a hidden tab, so a page that loads
 * in the background shows the starting number until the tab becomes visible. The progress bar
 * width and aria-valuenow are driven from the real value and are correct throughout, and the
 * displayed number catches up on the next visibility change.
 */
function useAnimatedNumber(target: number): number {
  const [value, setValue] = useState(target);
  const frame = useRef<number | undefined>(undefined);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setValue(target);
      return;
    }

    const from = value;
    const start = performance.now();
    const duration = 650;

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(from + (target - from) * eased));
      if (progress < 1) frame.current = requestAnimationFrame(step);
    };

    frame.current = requestAnimationFrame(step);
    return () => {
      if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    };
    // Intentionally keyed on the target only, restarting on every render would stall the tween.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  return value;
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "danger" | "muted" }) {
  return (
    <div className="min-w-0">
      <dt className="text-label font-medium uppercase text-ink-3">{label}</dt>
      <dd
        className={cn(
          "tnum mt-1 truncate font-mono text-data",
          tone === "danger" ? "text-danger" : tone === "muted" ? "text-ink-3" : "text-ink",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function Chip({
  tone,
  icon,
  label,
  items,
}: {
  tone: "warning" | "success";
  icon: React.ReactNode;
  label: string;
  items: string[];
}) {
  const styles =
    tone === "warning"
      ? "border-warning/35 bg-warning-soft text-warning"
      : "border-success/35 bg-success-soft text-success";
  return (
    <div className={cn("flex flex-wrap items-center gap-1.5 rounded-lg border px-2.5 py-1.5", styles)}>
      <span aria-hidden="true" className="shrink-0">
        {icon}
      </span>
      <span className="text-label font-semibold uppercase">{label}</span>
      <span className="tnum font-mono text-data opacity-90">{items.join(", ")}</span>
    </div>
  );
}

interface HealthCardProps {
  source: SourceSummary;
  onRefresh: () => void;
  isRefreshing: boolean;
  delayMs?: number;
}

export function HealthCard({ source, onRefresh, isRefreshing, delayMs = 0 }: HealthCardProps) {
  const { health } = source;
  const coverage = useAnimatedNumber(health.lastStatus === null ? 0 : health.fieldCoverage);
  const relative = relativeTime(health.lastRunAt);

  const coverageTone =
    health.fieldCoverage >= 100 ? "bg-success" : health.fieldCoverage >= 60 ? "bg-warning" : "bg-danger";

  const action = (
    <Button
      size="sm"
      variant="outline"
      onClick={onRefresh}
      disabled={isRefreshing}
      aria-label={`Refresh ${source.name}`}
    >
      {isRefreshing ? (
        <Loader2Icon aria-hidden="true" className="animate-spin" />
      ) : (
        <RotateCwIcon aria-hidden="true" />
      )}
      {isRefreshing ? "Collecting" : "Refresh"}
    </Button>
  );

  return (
    <Panel
      eyebrow="Collector health"
      title={source.name}
      action={action}
      delayMs={delayMs}
      className="border-line-strong shadow-raised"
    >
      {health.lastStatus === null ? (
        <PanelEmpty
          icon={<HeartPulseIcon aria-hidden="true" className="size-6" />}
          title="No runs yet"
          hint={`Run the ${source.name} collector to record the first snapshot and start tracking reliability.`}
          action={action}
        />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={health.lastStatus} />
            <span className="text-body text-ink-3">
              last run{" "}
              <time
                dateTime={health.lastRunAt ?? undefined}
                title={absoluteTime(health.lastRunAt)}
                className="tnum cursor-help font-mono text-ink-2 underline decoration-dotted underline-offset-4"
              >
                {relative ?? "unknown"}
              </time>
            </span>
            <a
              href={source.url}
              target="_blank"
              rel="noreferrer"
              className="ml-auto inline-flex items-center gap-1 text-body text-ink-3 hover:text-accent-solid"
            >
              source page
              <ArrowUpRightIcon aria-hidden="true" className="size-3.5" />
            </a>
          </div>

          <div>
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-label font-medium uppercase text-ink-3">Field coverage</p>
                <p className="tnum font-mono text-metric font-semibold text-ink">
                  {coverage}
                  <span className="text-heading text-ink-3">%</span>
                </p>
              </div>
              <p className="tnum pb-2 font-mono text-data text-ink-3">
                {health.fieldsThisRun} of {health.maxFieldsSeen} fields
              </p>
            </div>
            <div
              role="progressbar"
              aria-valuenow={health.fieldCoverage}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Field coverage"
              className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-raised-2"
            >
              <div
                className={cn("h-full rounded-full transition-[width] duration-700 ease-out", coverageTone)}
                style={{ width: `${health.fieldCoverage}%` }}
              />
            </div>
          </div>

          {health.missingFields.length > 0 || health.recoveredFields.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {health.missingFields.length > 0 ? (
                <Chip
                  tone="warning"
                  icon={<TriangleAlertIcon className="size-3.5" />}
                  label="Missing"
                  items={health.missingFields}
                />
              ) : null}
              {health.recoveredFields.length > 0 ? (
                <Chip
                  tone="success"
                  icon={<SparklesIcon className="size-3.5" />}
                  label="Recovered"
                  items={health.recoveredFields}
                />
              ) : null}
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-line bg-surface-raised-2 px-2.5 py-1.5 text-body text-ink-2">
              <ShieldCheckIcon aria-hidden="true" className="size-4 shrink-0 text-success" />
              All known fields present
            </div>
          )}

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 sm:grid-cols-4">
            <Stat label="Headlines" value={String(source.latestRowCount)} />
            <Stat label="Total runs" value={String(health.totalRuns)} />
            <Stat
              label="Fail streak"
              value={String(health.consecutiveFailures)}
              tone={health.consecutiveFailures > 0 ? "danger" : "muted"}
            />
            <Stat label="Captured" value={relativeTime(source.latestSnapshotAt) ?? "never"} tone="muted" />
          </dl>

          {source.latestRun?.error ? (
            <p className="rounded-lg border border-danger/40 bg-danger-soft px-3 py-2 text-body text-ink-2">
              <span className="font-medium text-danger">Last error: </span>
              {source.latestRun.error}
            </p>
          ) : null}
        </div>
      )}
    </Panel>
  );
}
