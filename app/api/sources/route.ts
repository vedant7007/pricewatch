// GET endpoint listing every tracked source with its latest run summary and latest snapshot size.

import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import type { RunRecord } from "@/lib/types";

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
}

export type SourcesResponse =
  | { ok: true; sources: SourceSummary[] }
  | { ok: false; error: string };

export async function GET(): Promise<NextResponse<SourcesResponse>> {
  try {
    const sources = await store.getSources();

    const summaries = await Promise.all(
      sources.map(async (source): Promise<SourceSummary> => {
        const [latestRun, latestSnapshot] = await Promise.all([
          store.getLatestRun(source.id),
          store.getLatestSnapshot(source.id),
        ]);
        return {
          id: source.id,
          name: source.name,
          url: source.url,
          configured: source.collectorId.trim() !== "" && source.url.trim() !== "",
          latestRun,
          latestSnapshotAt: latestSnapshot?.capturedAt ?? null,
          latestRowCount: latestSnapshot?.rows.length ?? 0,
        };
      }),
    );

    return NextResponse.json({ ok: true, sources: summaries });
  } catch (unexpected) {
    console.error("[sources] unexpected failure", unexpected);
    return NextResponse.json({ ok: false, error: "Could not load sources, check server logs." }, { status: 500 });
  }
}
