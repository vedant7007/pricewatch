// Read only fallback data for a demo deployment, so a cold serverless instance is never empty.

import fixture from "@/fixtures/demo-snapshots.json";
import type { RunRecord, Snapshot } from "@/lib/types";

/**
 * Gated on the deployment flag alone, deliberately not on NODE_ENV. Local development keeps
 * its real behaviour: an empty store shows the empty states that invite a first live collect.
 */
const FIXTURE_ENABLED = process.env.NEXT_PUBLIC_PRICEWATCH_DEMO === "1";

interface DemoFixture {
  snapshots: Snapshot[];
  runs: RunRecord[];
}

/**
 * Imported statically rather than read from disk, so the data is bundled into the function
 * and every instance answers identically with no filesystem access and no writes.
 */
const data = fixture as DemoFixture;

/** Newest instant in the fixture, used to rebase the whole set onto the current clock. */
const NEWEST = data.snapshots.reduce(
  (newest, snapshot) => Math.max(newest, Date.parse(snapshot.capturedAt)),
  Number.NEGATIVE_INFINITY,
);

/**
 * Shifts the fixture forward so its newest entry lands on now, preserving the spacing between
 * entries. The committed file stays byte stable while the dashboard still reads "just now".
 */
function rebase<T extends { capturedAt: string }>(items: T[], now: number): T[] {
  if (!Number.isFinite(NEWEST)) return items;
  const delta = now - NEWEST;
  return items.map((item) => ({ ...item, capturedAt: new Date(Date.parse(item.capturedAt) + delta).toISOString() }));
}

function byCapturedAt<T extends { capturedAt: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
}

export function demoFixtureSnapshots(sourceId: string, now: number = Date.now()): Snapshot[] {
  if (!FIXTURE_ENABLED) return [];
  return rebase(byCapturedAt(data.snapshots.filter((snapshot) => snapshot.sourceId === sourceId)), now);
}

export function demoFixtureRuns(sourceId: string, now: number = Date.now()): RunRecord[] {
  if (!FIXTURE_ENABLED) return [];
  return rebase(byCapturedAt(data.runs.filter((run) => run.sourceId === sourceId)), now);
}
