// Fixed demo plan data, shared by the demo scenario endpoint and the committed fixture generator.

import type { RunRecord, ScrapeRow } from "@/lib/types";

export type ScenarioStep = "healthy" | "degrade" | "recover";

/** The field the scenario drops and then restores. Named so the demo narration matches the UI. */
export const DEGRADED_FIELD = "billing_period";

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

export interface DemoPlans {
  rows: ScrapeRow[];
  /** The one price move applied on recover, so the changes feed always has an entry. */
  priceMove: { key: string; field: string; to: string };
}

/**
 * Both sets keep billing_period on every row, which is what the degrade and recover steps
 * remove and restore, so the reliability story is identical whichever source is selected.
 */
export const DEMO_PLANS: Record<string, DemoPlans> = {
  "source-a": { rows: VERCEL_ROWS, priceMove: { key: "Pro", field: "monthly_price", to: "$24" } },
  "source-b": { rows: NETLIFY_ROWS, priceMove: { key: "Starter", field: "price", to: "$12" } },
};

/** Any source beyond the two configured ones falls back to the first set. */
export function plansFor(sourceId: string): DemoPlans {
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
export function buildScenarioSteps(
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

