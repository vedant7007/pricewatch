// Development only endpoint that injects a synthetic snapshot with a field removed, to demonstrate detection and recovery.

import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getSource, sources } from "@/config/sources";
import { collectorFields } from "@/lib/diff";
import { store } from "@/lib/store";
import type { ScrapeRow, Snapshot } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export type SeedResponse =
  | { ok: true; sourceId: string; removedField: string; snapshotId: string }
  | { ok: false; error: string };

/** Fields rows are identified by. Removing one of these would break matching, not demonstrate it. */
const IDENTITY_FIELDS = ["plan_name", "planname", "plan", "name", "title", "tier", "product", "sku", "id"];

/** Fallback rows used when a source has no snapshot yet, so the demo works from a cold start. */
const SYNTHETIC_ROWS: ScrapeRow[] = [
  { key: "Hobby", plan_name: "Hobby", monthly_price: "$0", billing_period: "/mo.", features: '["Seeded row"]' },
  { key: "Pro", plan_name: "Pro", monthly_price: "$18", billing_period: "/mo.", features: '["Seeded row"]' },
];

export async function POST(request: Request): Promise<NextResponse<SeedResponse>> {
  // Guarded, never available in a production deployment.
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  try {
    const body: unknown = await request.json().catch(() => ({}));
    const requested =
      typeof body === "object" && body !== null && typeof (body as { sourceId?: unknown }).sourceId === "string"
        ? (body as { sourceId: string }).sourceId
        : undefined;

    const source = requested === undefined ? sources[0] : getSource(requested);
    if (!source) {
      return NextResponse.json({ ok: false, error: `Unknown sourceId: ${requested}` }, { status: 404 });
    }

    const latest = await store.getLatestSnapshot(source.id);
    const baseRows = latest && latest.rows.length > 0 ? latest.rows : SYNTHETIC_ROWS;

    // Drop a real data field, never the one rows are identified by, so the seeded snapshot
    // still lines up with the next real collect and the recovery is visible.
    const fields = collectorFields(baseRows);
    const droppable = fields.filter((field) => !IDENTITY_FIELDS.includes(field.toLowerCase()));
    const pool = droppable.length > 0 ? droppable : fields;
    const removedField = pool.length > 0 ? pool[pool.length - 1] : "features";

    const rows: ScrapeRow[] = baseRows.map((row) => {
      const copy: ScrapeRow = { ...row };
      delete copy[removedField];
      return copy;
    });

    const snapshot: Snapshot = {
      id: randomUUID(),
      sourceId: source.id,
      capturedAt: new Date().toISOString(),
      rows,
    };

    await store.saveSnapshot(snapshot);
    await store.saveRun({
      id: randomUUID(),
      sourceId: source.id,
      status: "partial",
      fieldCount: collectorFields(rows).length,
      rowCount: rows.length,
      capturedAt: snapshot.capturedAt,
      error: `Seeded degradation, field "${removedField}" removed on purpose.`,
    });

    return NextResponse.json({ ok: true, sourceId: source.id, removedField, snapshotId: snapshot.id });
  } catch (unexpected) {
    console.error("[dev/seed] unexpected failure", unexpected);
    return NextResponse.json({ ok: false, error: "Seed failed, check server logs." }, { status: 500 });
  }
}
