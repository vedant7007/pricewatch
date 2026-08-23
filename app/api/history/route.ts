// GET endpoint that reshapes a source's snapshots into chartable price points, one line per tracked row.

import { NextResponse } from "next/server";
import { getSource } from "@/config/sources";
import { collectorFields, parseNumeric } from "@/lib/diff";
import { store } from "@/lib/store";
import type { ScrapeRow, Snapshot } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Series name used when a domain has no numeric field and we trend row volume instead. */
const VOLUME_SERIES = "Rows tracked";

/** Field names that most likely hold a price, in preference order. */
const PRICE_FIELD_HINTS = ["price", "cost", "amount", "rate", "fee"];

/**
 * Fields that must never be charted even though a number can be scraped out of them. A url
 * ending in "demo-ai-1" parses to -1, which is how this guard earned its place.
 */
const NEVER_NUMERIC = /url|link|href|slug|guid|id|key|date|time|published|posted|age|ago|duration/i;

/** A real measure is short. Urls and prose are not, which keeps stray digits out of the chart. */
const MAX_NUMERIC_VALUE_LENGTH = 24;

/**
 * A measure has to be numeric for most rows, not just one. Outlet names like "9to5Mac" put a
 * digit in an otherwise textual column, and without this share test a single one of them was
 * enough to make the chart pick the source column and then plot nulls.
 */
const MIN_NUMERIC_SHARE = 0.6;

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

  const fields = collectorFields(rows).filter((field) => !NEVER_NUMERIC.test(field));
  const numericCount = (field: string): number =>
    rows.filter((row) => {
      const value = row[field];
      return (
        typeof value === "string" &&
        value.length <= MAX_NUMERIC_VALUE_LENGTH &&
        parseNumeric(value) !== null
      );
    }).length;

  const threshold = rows.length * MIN_NUMERIC_SHARE;

  for (const hint of PRICE_FIELD_HINTS) {
    const hinted = fields.filter((field) => field.toLowerCase().includes(hint) && numericCount(field) >= threshold);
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
  return bestCount >= threshold ? best : null;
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
    if (snapshots.length === 0) {
      return NextResponse.json({ ok: true, data: { sourceId, priceField, keys: [], points: [] } });
    }

    /**
     * Some domains have no numeric field to trend at all, news headlines being the obvious
     * one. Rather than render an empty chart forever, fall back to the one number that is
     * always meaningful: how many rows each run tracked. A collapse in that count is itself
     * a reliability signal.
     */
    if (priceField === null) {
      const points: HistoryPoint[] = snapshots.map((snapshot) => ({
        capturedAt: snapshot.capturedAt,
        values: { [VOLUME_SERIES]: snapshot.rows.length },
      }));
      return NextResponse.json({ ok: true, data: { sourceId, priceField, keys: [VOLUME_SERIES], points } });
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
