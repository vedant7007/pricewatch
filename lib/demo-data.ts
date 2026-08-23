// Fixed demo headline data, shared by the demo scenario endpoint and the committed fixture generator.

import type { RunRecord, ScrapeRow } from "@/lib/types";

export type ScenarioStep = "healthy" | "degrade" | "recover";

/** The field the scenario drops and then restores. Named so the demo narration matches the UI. */
export const DEGRADED_FIELD = "published";

/**
 * Fixed headlines per topic, so every take of the demo looks identical. The shape mirrors
 * what a Google News RSS collector returns: title, source, pubDate and link.
 */
const AI_HEADLINES: ScrapeRow[] = [
  { key: "https://news.google.com/rss/articles/demo-ai-1", headline_title: "OpenAI leader warns of persistent AI cyber-attacks", source_or_site: "The Guardian", published: "2 hours ago", article_url: "https://news.google.com/rss/articles/demo-ai-1" },
  { key: "https://news.google.com/rss/articles/demo-ai-2", headline_title: "EU opens consultation on frontier model reporting rules", source_or_site: "Reuters", published: "5 hours ago", article_url: "https://news.google.com/rss/articles/demo-ai-2" },
  { key: "https://news.google.com/rss/articles/demo-ai-3", headline_title: "Chipmaker raises guidance on sustained AI datacentre demand", source_or_site: "Financial Times", published: "9 hours ago", article_url: "https://news.google.com/rss/articles/demo-ai-3" },
  { key: "https://news.google.com/rss/articles/demo-ai-4", headline_title: "Researchers publish benchmark for long context retrieval", source_or_site: "Ars Technica", published: "14 hours ago", article_url: "https://news.google.com/rss/articles/demo-ai-4" },
];

const STARTUP_HEADLINES: ScrapeRow[] = [
  { key: "https://news.google.com/rss/articles/demo-su-1", headline_title: "Seed rounds rebound as investors return to early stage", source_or_site: "TechCrunch", published: "1 hour ago", article_url: "https://news.google.com/rss/articles/demo-su-1" },
  { key: "https://news.google.com/rss/articles/demo-su-2", headline_title: "Founders shift to revenue first after a slow funding quarter", source_or_site: "Sifted", published: "6 hours ago", article_url: "https://news.google.com/rss/articles/demo-su-2" },
  { key: "https://news.google.com/rss/articles/demo-su-3", headline_title: "Accelerator expands its programme to three new cities", source_or_site: "Business Insider", published: "11 hours ago", article_url: "https://news.google.com/rss/articles/demo-su-3" },
];

export interface DemoPlans {
  rows: ScrapeRow[];
  /** The one price move applied on recover, so the changes feed always has an entry. */
  /** The one field value that moves on recover, so the change feed always has an entry. */
  fieldMove: { key: string; field: string; to: string };
}

/**
 * Both sets keep the published field on every row, which is what the degrade and recover steps
 * remove and restore, so the reliability story is identical whichever source is selected.
 */
export const DEMO_PLANS: Record<string, DemoPlans> = {
  "topic-ai": {
    rows: AI_HEADLINES,
    fieldMove: {
      key: "https://news.google.com/rss/articles/demo-ai-1",
      field: "headline_title",
      to: "OpenAI leader warns of persistent AI cyber-attacks on critical infrastructure",
    },
  },
  "topic-startups": {
    rows: STARTUP_HEADLINES,
    fieldMove: {
      key: "https://news.google.com/rss/articles/demo-su-1",
      field: "source_or_site",
      to: "TechCrunch Europe",
    },
  },
};

/** Any source beyond the two configured ones falls back to the first set. */
export function plansFor(sourceId: string): DemoPlans {
  return DEMO_PLANS[sourceId] ?? DEMO_PLANS["topic-ai"];
}

function recoveredRows(plans: DemoPlans): ScrapeRow[] {
  const { key, field, to } = plans.fieldMove;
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

