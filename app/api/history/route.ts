// GET endpoint that reshapes a source's snapshots into chartable price points, one line per tracked row.

import { NextResponse } from "next/server";
import { getSource } from "@/config/sources";
import { collectorFields, parseNumeric } from "@/lib/diff";
import { store } from "@/lib/store";
import type { ScrapeRow, Snapshot } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Field names that most likely hold a price, in preference order. */
const PRICE_FIELD_HINTS = ["price", "cost", "amount", "rate", "fee"];

/**
 * One point on the chart. Every tracked row key maps to its numeric price at that moment,
 * or null when the row was absent from that snapshot, which recharts renders as a gap
 * rather than a misleading straight line.
 */
export interface HistoryPoint {
  capturedAt: string;
  values: Record<string, number | null>;
}

export interface HistoryResponseData {
  sourceId: string;
  /** The field the numbers were read from, so the UI can label the axis honestly. */
  priceField: string | null;
  /** Stable row keys, one chart line each. */
  keys: string[];
  points: HistoryPoint[];
}

export type HistoryResponse =
  | { ok: true; data: HistoryResponseData }
  | { ok: false; error: string };

/**
 * Picks the field to chart. A name hint wins, otherwise we take the field whose values
 * parse as numbers most often, so a collector that calls it "monthly" still charts.
 */
function pickPriceField(snapshots: Snapshot[]): string | null {
  const rows = snapshots.flatMap((snapshot) => snapshot.rows);
  if (rows.length === 0) return null;

  const fields = collectorFields(rows);
  const numericCount = (field: string): number =>
    rows.filter((row) => typeof row[field] === "string" && parseNumeric(row[field]) !== null).length;

  for (const hint of PRICE_FIELD_HINTS) {
    const hinted = fields.filter((field) => field.toLowerCase().includes(hint) && numericCount(field) > 0);
    if (hinted.length > 0) return hinted[0];
  }

  let best: string | null = null;
  let bestCount = 0;
  for (const field of fields) {
    const count = numericCount(field);
    if (count > bestCount) {
      best = field;
      bestCount = count;
    }
  }
  return bestCount > 0 ? best : null;
}

function priceOf(row: ScrapeRow | undefined, priceField: string): number | null {
  const raw = row?.[priceField];
  // parseNumeric is the single source of truth for turning "$20/mo" into 20, shared with the diff.
  return typeof raw === "string" ? parseNumeric(raw) : null;
}

export async function GET(request: Request): Promise<NextResponse<HistoryResponse>> {
  try {
    const sourceId = new URL(request.url).searchParams.get("sourceId");
    if (sourceId === null || sourceId.trim() === "") {
      return NextResponse.json({ ok: false, error: "Missing required query parameter: sourceId" }, { status: 400 });
    }
    if (!getSource(sourceId)) {
      return NextResponse.json({ ok: false, error: `Unknown sourceId: ${sourceId}` }, { status: 404 });
    }

    const snapshots = await store.getSnapshots(sourceId);
    const priceField = pickPriceField(snapshots);

    // No snapshots yet, or nothing numeric to chart, is an empty series and not an error.
    if (snapshots.length === 0 || priceField === null) {
      return NextResponse.json({ ok: true, data: { sourceId, priceField, keys: [], points: [] } });
    }

    // Rows are matched across snapshots by their stable key, so a plan that disappears for
    // one run leaves a gap in its line instead of shifting the other lines.
    const keys = [
      ...new Set(snapshots.flatMap((snapshot) => snapshot.rows.map((row) => row.key).filter((key) => key !== ""))),
    ].sort();

    const points: HistoryPoint[] = snapshots.map((snapshot) => {
      const byKey = new Map(snapshot.rows.map((row) => [row.key, row]));
      const values: Record<string, number | null> = {};
      for (const key of keys) values[key] = priceOf(byKey.get(key), priceField);
      return { capturedAt: snapshot.capturedAt, values };
    });

    return NextResponse.json({ ok: true, data: { sourceId, priceField, keys, points } });
  } catch (unexpected) {
    console.error("[history] unexpected failure", unexpected);
    return NextResponse.json({ ok: false, error: "Could not load history, check server logs." }, { status: 500 });
  }
}
