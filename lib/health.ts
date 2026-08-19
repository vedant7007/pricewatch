// Computes collector reliability for one source: status, field coverage, missing and recovered fields, failure streak.

import { collectorFields } from "@/lib/diff";
import { store } from "@/lib/store";
import type { RunStatus } from "@/lib/types";

export interface CollectorHealth {
  sourceId: string;
  /** Null when the source has never been collected. */
  lastStatus: RunStatus | null;
  lastRunAt: string | null;
  /** Fields seen in the latest snapshot divided by the most ever seen, as a percentage 0 to 100. */
  fieldCoverage: number;
  fieldsThisRun: number;
  maxFieldsSeen: number;
  /** Fields seen before that the latest snapshot no longer has. */
  missingFields: string[];
  /** Fields that were absent in the previous snapshot and are present again in the latest. */
  recoveredFields: string[];
  /** Failed runs since the last successful one. */
  consecutiveFailures: number;
  totalRuns: number;
}

export async function computeHealth(sourceId: string): Promise<CollectorHealth> {
  const [runs, snapshots] = await Promise.all([store.getRuns(sourceId), store.getSnapshots(sourceId)]);

  const lastRun = runs.length > 0 ? runs[runs.length - 1] : null;

  // Count backwards from the newest run until the first run that did not fail.
  let consecutiveFailures = 0;
  for (let i = runs.length - 1; i >= 0; i -= 1) {
    if (runs[i].status !== "failed") break;
    consecutiveFailures += 1;
  }

  const latest = snapshots.length > 0 ? snapshots[snapshots.length - 1] : null;
  const previous = snapshots.length > 1 ? snapshots[snapshots.length - 2] : null;

  const latestFields = latest ? collectorFields(latest.rows) : [];
  const previousFields = previous ? collectorFields(previous.rows) : [];

  // The reference is every field this collector has ever produced, so a field that quietly
  // stops being extracted lowers coverage instead of disappearing without a trace.
  const everSeen = new Set<string>();
  for (const snapshot of snapshots) {
    for (const field of collectorFields(snapshot.rows)) everSeen.add(field);
  }

  const maxFieldsSeen = everSeen.size;
  const fieldsThisRun = latestFields.length;
  const fieldCoverage = maxFieldsSeen === 0 ? 0 : Math.round((fieldsThisRun / maxFieldsSeen) * 100);

  const latestSet = new Set(latestFields);
  const missingFields = [...everSeen].filter((field) => !latestSet.has(field)).sort();
  const recoveredFields = previous
    ? latestFields.filter((field) => !previousFields.includes(field)).sort()
    : [];

  return {
    sourceId,
    lastStatus: lastRun?.status ?? null,
    lastRunAt: lastRun?.capturedAt ?? null,
    fieldCoverage,
    fieldsThisRun,
    maxFieldsSeen,
    missingFields,
    recoveredFields,
    consecutiveFailures,
    totalRuns: runs.length,
  };
}
