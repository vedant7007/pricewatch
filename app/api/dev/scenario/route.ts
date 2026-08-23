// Development only endpoint that stages a deterministic healthy, degraded, recovered demo sequence.

import { NextResponse } from "next/server";
import { getSource, sources } from "@/config/sources";
import { DEMO_ENABLED } from "@/lib/demo-mode";
import { DEGRADED_FIELD, buildScenarioSteps, plansFor, type ScenarioStep } from "@/lib/demo-data";
import { collectorFields } from "@/lib/diff";
import { store } from "@/lib/store";
import type { Snapshot } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STEPS = ["healthy", "degrade", "recover"] as const;

export type ScenarioResponse =
  | { ok: true; sourceId: string; step: ScenarioStep; missingField: string; snapshots: number }
  | { ok: false; error: string };

function parseStep(value: unknown): ScenarioStep | null {
  return typeof value === "string" && STEPS.includes(value as ScenarioStep) ? (value as ScenarioStep) : null;
}

export async function POST(request: Request): Promise<NextResponse<ScenarioResponse>> {
  // Guarded. Off in any production build unless that deployment explicitly opts in.
  if (!DEMO_ENABLED) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  try {
    const body: unknown = await request.json().catch(() => ({}));
    const raw = (body ?? {}) as { step?: unknown; sourceId?: unknown };

    const step = parseStep(raw.step);
    if (step === null) {
      return NextResponse.json(
        { ok: false, error: `Invalid step. Expected one of: ${STEPS.join(", ")}` },
        { status: 400 },
      );
    }

    const source = typeof raw.sourceId === "string" ? getSource(raw.sourceId) : sources[0];
    if (!source) {
      return NextResponse.json({ ok: false, error: `Unknown sourceId: ${String(raw.sourceId)}` }, { status: 404 });
    }

    const plan = buildScenarioSteps(step, plansFor(source.id));

    // Timestamps are spaced two minutes apart ending now, so relative times read the same
    // on every take while staying fresh.
    const spacingMs = 2 * 60 * 1000;
    const now = Date.now();

    await store.clearSource(source.id);

    for (const [index, entry] of plan.entries()) {
      const capturedAt = new Date(now - (plan.length - 1 - index) * spacingMs).toISOString();
      const snapshot: Snapshot = {
        id: `demo-${source.id}-${step}-${index}`,
        sourceId: source.id,
        capturedAt,
        rows: entry.rows,
      };
      await store.saveSnapshot(snapshot);
      await store.saveRun({
        id: `demo-run-${source.id}-${step}-${index}`,
        sourceId: source.id,
        status: entry.status,
        fieldCount: collectorFields(entry.rows).length,
        rowCount: entry.rows.length,
        capturedAt,
        ...(entry.error ? { error: entry.error } : {}),
      });
    }

    return NextResponse.json({
      ok: true,
      sourceId: source.id,
      step,
      missingField: DEGRADED_FIELD,
      snapshots: plan.length,
    });
  } catch (unexpected) {
    console.error("[dev/scenario] unexpected failure", unexpected);
    return NextResponse.json({ ok: false, error: "Scenario failed, check server logs." }, { status: 500 });
  }
}
