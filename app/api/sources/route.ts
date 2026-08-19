// GET endpoint returning everything the dashboard needs per source: latest run, rows, diff and collector health.

import { NextResponse } from "next/server";
import { diffSnapshots, type DiffResult } from "@/lib/diff";
import { computeHealth, type CollectorHealth } from "@/lib/health";
import { store } from "@/lib/store";
import type { RunRecord, ScrapeRow } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export interface SourceSummary {
  id: string;
  name: string;
  url: string;
  /** True when a collector id is configured, so the UI can explain an unconfigured source. */
  configured: boolean;
  latestRun: RunRecord | null;
  latestSnapshotAt: string | null;
  latestRowCount: number;
  latestRows: ScrapeRow[];
  /** Diff between the two most recent snapshots, null until there are two. */
  latestDiff: DiffResult | null;
  health: CollectorHealth;
}

export type SourcesResponse =
  | { ok: true; sources: SourceSummary[] }
  | { ok: false; error: string };

export async function GET(): Promise<NextResponse<SourcesResponse>> {
  try {
    const sources = await store.getSources();

    const summaries = await Promise.all(
      sources.map(async (source): Promise<SourceSummary> => {
        const [latestRun, snapshots, health] = await Promise.all([
          store.getLatestRun(source.id),
          store.getSnapshots(source.id),
          computeHealth(source.id),
        ]);

        const latest = snapshots.length > 0 ? snapshots[snapshots.length - 1] : null;
        const previous = snapshots.length > 1 ? snapshots[snapshots.length - 2] : null;

        return {
          id: source.id,
          name: source.name,
          url: source.url,
          configured: source.collectorId.trim() !== "" && source.url.trim() !== "",
          latestRun,
          latestSnapshotAt: latest?.capturedAt ?? null,
          latestRowCount: latest?.rows.length ?? 0,
          latestRows: latest?.rows ?? [],
          latestDiff: latest && previous ? diffSnapshots(previous, latest) : null,
          health,
        };
      }),
    );

    return NextResponse.json({ ok: true, sources: summaries });
  } catch (unexpected) {
    console.error("[sources] unexpected failure", unexpected);
    return NextResponse.json({ ok: false, error: "Could not load sources, check server logs." }, { status: 500 });
  }
}
