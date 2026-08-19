// POST endpoint that runs one or all collectors, persists snapshots and run records, and returns the diff.

import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getSource, sources } from "@/config/sources";
import { runCollector } from "@/lib/brightdata";
import { collectorFields, diffSnapshots, type DiffResult } from "@/lib/diff";
import { store } from "@/lib/store";
import type { RunStatus, Snapshot, Source } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export interface CollectSourceResult {
  sourceId: string;
  sourceName: string;
  status: RunStatus;
  rowCount: number;
  fieldCount: number;
  capturedAt: string;
  diff: DiffResult | null;
  error?: string;
}

export type CollectResponse =
  | { ok: true; results: CollectSourceResult[] }
  | { ok: false; error: string };

/** Runs one collector and persists whatever happened, including failures. Never throws. */
async function collectOne(source: Source): Promise<CollectSourceResult> {
  const capturedAt = new Date().toISOString();
  const previous = await store.getLatestSnapshot(source.id);
  const result = await runCollector(source.collectorId, source.url);

  if (!result.ok) {
    await store.saveRun({
      id: randomUUID(),
      sourceId: source.id,
      status: "failed",
      fieldCount: 0,
      rowCount: 0,
      capturedAt,
      error: result.error,
    });
    return {
      sourceId: source.id,
      sourceName: source.name,
      status: "failed",
      rowCount: 0,
      fieldCount: 0,
      capturedAt,
      diff: null,
      error: result.error,
    };
  }

  const rows = result.value;
  const snapshot: Snapshot = { id: randomUUID(), sourceId: source.id, capturedAt, rows };
  const diff = diffSnapshots(previous, snapshot);
  // A run that parsed cleanly but returned nothing is "partial", not a healthy "ok".
  const status: RunStatus = rows.length === 0 ? "partial" : "ok";
  const fieldCount = rows.length > 0 ? collectorFields([rows[0]]).length : 0;

  await store.saveSnapshot(snapshot);
  await store.saveRun({
    id: randomUUID(),
    sourceId: source.id,
    status,
    fieldCount,
    rowCount: rows.length,
    capturedAt,
  });

  return {
    sourceId: source.id,
    sourceName: source.name,
    status,
    rowCount: rows.length,
    fieldCount,
    capturedAt,
    diff,
  };
}

export async function POST(request: Request): Promise<NextResponse<CollectResponse>> {
  try {
    // An empty or non-JSON body means "collect everything".
    const body: unknown = await request.json().catch(() => ({}));
    const sourceId =
      typeof body === "object" && body !== null && typeof (body as { sourceId?: unknown }).sourceId === "string"
        ? (body as { sourceId: string }).sourceId
        : undefined;

    let targets: Source[];
    if (sourceId === undefined) {
      targets = sources;
    } else {
      const match = getSource(sourceId);
      if (!match) {
        return NextResponse.json({ ok: false, error: `Unknown sourceId: ${sourceId}` }, { status: 404 });
      }
      targets = [match];
    }

    // Sequential on purpose: one failing collector must not stop the others, and the
    // JSON store serializes writes anyway.
    const results: CollectSourceResult[] = [];
    for (const source of targets) {
      results.push(await collectOne(source));
    }

    return NextResponse.json({ ok: true, results });
  } catch (unexpected) {
    // Log server side, return a generic message so no stack trace reaches the client.
    console.error("[collect] unexpected failure", unexpected);
    return NextResponse.json({ ok: false, error: "Collection failed unexpectedly, check server logs." }, { status: 500 });
  }
}
