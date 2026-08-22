// Development only endpoint that stages a deterministic healthy, degraded, recovered demo sequence.

import { NextResponse } from "next/server";
import { getSource, sources } from "@/config/sources";
import { DEMO_ENABLED } from "@/lib/demo-mode";
import { collectorFields } from "@/lib/diff";
import { store } from "@/lib/store";
import type { RunRecord, ScrapeRow, Snapshot } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STEPS = ["healthy", "degrade", "recover"] as const;
type ScenarioStep = (typeof STEPS)[number];

export type ScenarioResponse =
  | { ok: true; sourceId: string; step: ScenarioStep; missingField: string; snapshots: number }
  | { ok: false; error: string };

/** The field the scenario drops and then restores. Named so the demo narration matches the UI. */
const DEGRADED_FIELD = "billing_period";

/**
 * Fixed rows per source, so every take of the demo looks identical and the Compare view has
 * genuinely different plans to align. The shapes mirror what each real Scraper Studio
 * collector returns, including the fact that the two collectors name their price field
 * differently (monthly_price against price).
 */
const VERCEL_ROWS: ScrapeRow[] = [
  {
    key: "Hobby",
    plan_name: "Hobby",
    monthly_price: "$0",
    billing_period: "/mo.",
    features: '["Deploy from Git in seconds","Automatic CI/CD","Global CDN","DDoS mitigation"]',
  },
  {
    key: "Pro",
    plan_name: "Pro",
    monthly_price: "$20",
    billing_period: "/mo.",
    features: '["All Hobby features","Included usage credit","Team collaboration","Faster builds"]',
  },
  {
    key: "Enterprise",
    plan_name: "Enterprise",
    monthly_price: "Custom",
    billing_period: "/mo.",
    features: '["All Pro features","SCIM and directory sync","99.99% SLA","Advanced support"]',
  },
];

const NETLIFY_ROWS: ScrapeRow[] = [
  {
    key: "Free",
    plan_name: "Free",
    price: "$0",
    billing_period: "forever",
    features: '["Deploy from Git or CLI","Unlimited deploy previews","Global edge network","Instant rollbacks"]',
  },
  {
    key: "Starter",
    plan_name: "Starter",
    price: "$9",
    billing_period: "/month",
    features: '["All Free features","Custom domains with SSL","Password protected sites","Email support"]',
  },
  {
    key: "Pro",
    plan_name: "Pro",
    price: "$19",
    billing_period: "/month per member",
    features: '["All Starter features","Background functions","Analytics","Slack and email support"]',
  },
  {
    key: "Enterprise",
    plan_name: "Enterprise",
    price: "Custom",
    billing_period: "/month",
    features: '["All Pro features","SAML single sign on","Dedicated support","Custom SLA"]',
  },
];

interface DemoPlans {
  rows: ScrapeRow[];
  /** The one price move applied on recover, so the changes feed always has an entry. */
  priceMove: { key: string; field: string; to: string };
}

/**
 * Both sets keep billing_period on every row, which is what the degrade and recover steps
 * remove and restore, so the reliability story is identical whichever source is selected.
 */
const DEMO_PLANS: Record<string, DemoPlans> = {
  "source-a": { rows: VERCEL_ROWS, priceMove: { key: "Pro", field: "monthly_price", to: "$24" } },
  "source-b": { rows: NETLIFY_ROWS, priceMove: { key: "Starter", field: "price", to: "$12" } },
};

/** Any source beyond the two configured ones falls back to the first set. */
function plansFor(sourceId: string): DemoPlans {
  return DEMO_PLANS[sourceId] ?? DEMO_PLANS["source-a"];
}

function recoveredRows(plans: DemoPlans): ScrapeRow[] {
  const { key, field, to } = plans.priceMove;
  return plans.rows.map((row) => (row.key === key ? { ...row, [field]: to } : { ...row }));
}

function withoutField(rows: ScrapeRow[], field: string): ScrapeRow[] {
  return rows.map((row) => {
    const copy: ScrapeRow = { ...row };
    delete copy[field];
    return copy;
  });
}

/**
 * Builds the snapshot sequence for a step. Each step rebuilds the whole history from
 * scratch, so the buttons can be pressed in any order and always land in the same state.
 */
function planFor(
  step: ScenarioStep,
  plans: DemoPlans,
): Array<{ rows: ScrapeRow[]; status: RunRecord["status"]; error?: string }> {
  const healthy = [
    { rows: plans.rows, status: "ok" as const },
    { rows: plans.rows, status: "ok" as const },
  ];
  if (step === "healthy") return healthy;

  const degraded = [
    ...healthy,
    {
      rows: withoutField(plans.rows, DEGRADED_FIELD),
      status: "partial" as const,
      error: `Extraction degraded, the "${DEGRADED_FIELD}" field was not found on the page.`,
    },
  ];
  if (step === "degrade") return degraded;

  return [...degraded, { rows: recoveredRows(plans), status: "ok" as const }];
}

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

    const plan = planFor(step, plansFor(source.id));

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
