// The quietest surface on the page: one continuous instrument reading real collector health.

"use client";

import { Marker, StateDot } from "@/components/site/primitives";
import { absoluteTime, relativeTime } from "@/lib/format";
import type { TopicView } from "@/lib/newsroom";
import { cn } from "@/lib/utils";

interface Point {
  capturedAt: string;
  value: number | null;
}

function Reading({
  label,
  value,
  tone,
  title,
}: {
  label: string;
  value: string;
  tone?: "healthy" | "signal" | "plain";
  title?: string;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-6 border-t border-line py-4">
      <span className="font-mono text-[0.64rem] uppercase tracking-[0.2em] text-ink-3">{label}</span>
      <span
        title={title}
        className={cn(
          "tnum font-mono text-[0.95rem]",
          tone === "healthy" && "text-success",
          tone === "signal" && "text-accent-solid",
          (tone === undefined || tone === "plain") && "text-ink",
        )}
      >
        {value}
      </span>
    </div>
  );
}

export function HealthInstrument({ topic, points }: { topic: TopicView | null; points: Point[] }) {
  const health = topic?.health ?? null;
  const degraded = health !== null && health.fieldCoverage < 100;
  const failing = health?.lastStatus === "failed";

  const values = points.map((point) => point.value ?? 0);
  const peak = Math.max(1, ...values);

  return (
    <div className="border-t border-line bg-surface-sunken/40">
      <div className="mx-auto w-full max-w-[110rem] px-5 py-20 sm:px-8 sm:py-32">
        <div className="grid gap-16 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1fr)]">
          <div>
            <Marker label="Pipeline" value="Health" />
            <h2 className="mt-5 max-w-[14ch] font-editorial text-editorial text-ink">
              The machinery is under control.
            </h2>

            <p className="mt-8 flex items-center gap-3">
              <StateDot
                tone={failing ? "live" : degraded ? "warning" : "healthy"}
                breathing={!failing && !degraded}
              />
              <span
                className={cn(
                  "font-mono text-[0.72rem] uppercase tracking-[0.2em]",
                  failing ? "text-accent-solid" : degraded ? "text-warning" : "text-success",
                )}
              >
                {failing ? "Collector failing" : degraded ? "Degraded" : "Healthy"}
              </span>
            </p>

            {health && health.missingFields.length > 0 ? (
              <p className="mt-4 font-mono text-[0.68rem] text-warning">
                Missing: {health.missingFields.join(", ")}
              </p>
            ) : null}
            {health && health.recoveredFields.length > 0 ? (
              <p className="mt-2 font-mono text-[0.68rem] text-success">
                Recovered: {health.recoveredFields.join(", ")}
              </p>
            ) : null}
          </div>

          <div>
            <Reading
              label="Field coverage"
              value={health ? `${health.fieldCoverage}%` : "---"}
              tone={degraded ? "signal" : "healthy"}
            />
            <Reading
              label="Fields this run"
              value={health ? `${health.fieldsThisRun} of ${health.maxFieldsSeen}` : "---"}
            />
            <Reading
              label="Headlines ingested"
              value={topic ? String(topic.totalHeadlines).padStart(4, "0") : "----"}
            />
            <Reading label="Total runs" value={health ? String(health.totalRuns).padStart(3, "0") : "---"} />
            <Reading
              label="Consecutive failures"
              value={health ? String(health.consecutiveFailures).padStart(2, "0") : "--"}
              tone={health && health.consecutiveFailures > 0 ? "signal" : "healthy"}
            />
            <Reading
              label="Last successful run"
              value={relativeTime(topic?.latestRun ?? null) ?? "never"}
              title={absoluteTime(topic?.latestRun ?? null)}
            />

            {/* History as a hairline plot. A collapse in volume is itself a reliability signal. */}
            <div className="border-t border-line pt-6">
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-[0.64rem] uppercase tracking-[0.2em] text-ink-3">
                  Headlines per run
                </span>
                <span className="tnum font-mono text-[0.68rem] text-ink-3">
                  {points.length} run{points.length === 1 ? "" : "s"}
                </span>
              </div>

              {points.length === 0 ? (
                <p className="pt-4 font-mono text-[0.68rem] text-ink-3">No history yet.</p>
              ) : (
                <div className="mt-5 flex h-20 items-end gap-[3px]" role="img" aria-label="Headlines collected per run">
                  {points.map((point, index) => (
                    <span
                      key={`${point.capturedAt}-${index}`}
                      title={`${absoluteTime(point.capturedAt)}: ${point.value ?? 0}`}
                      className="flex-1 bg-technical/50 transition-colors hover:bg-technical"
                      style={{ height: `${Math.max(4, ((point.value ?? 0) / peak) * 100)}%` }}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
