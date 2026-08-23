// Derives the newsroom view models from the real API payloads, with a clearly marked fallback.

import type { SourceSummary } from "@/app/api/sources/route";
import type { DiffResult } from "@/lib/diff";
import { relativeTime } from "@/lib/format";
import { toHeadline } from "@/lib/headline";
import type { ScrapeRow } from "@/lib/types";

/** How a headline is behaving relative to the previous run. */
export type HeadlineState = "new" | "active" | "dropped";

export interface HeadlineItem {
  id: string;
  headline: string;
  source: string;
  /** Raw publication value exactly as the collector returned it. */
  published: string;
  /** Human relative age, or null when the value is not a parseable date. */
  age: string | null;
  url: string;
  state: HeadlineState;
}

export interface OutletActivity {
  name: string;
  headlines: number;
  /** Share of this topic's headlines, 0 to 1, used to size the typography. */
  share: number;
  newest: string | null;
}

export interface TopicView {
  id: string;
  name: string;
  feedUrl: string;
  configured: boolean;
  headlines: HeadlineItem[];
  outlets: OutletActivity[];
  totalHeadlines: number;
  newCount: number;
  droppedCount: number;
  shiftedCount: number;
  /** Words ranked by how often they appear across the current headlines. */
  coverage: Array<{ word: string; weight: number; count: number }>;
  health: SourceSummary["health"];
  latestRun: string | null;
  diff: DiffResult | null;
  /** True when nothing has been collected and the view is running on fallback content. */
  isFallback: boolean;
}

/**
 * Words with no editorial signal. Kept deliberately short: the point of the coverage view
 * is to show what the topic is actually about, not to run a full stopword pipeline.
 */
const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "but", "for", "to", "of", "in", "on", "at", "by", "with",
  "from", "as", "is", "are", "was", "were", "be", "been", "it", "its", "this", "that",
  "these", "those", "will", "would", "can", "could", "has", "have", "had", "not", "no",
  "new", "says", "said", "after", "over", "into", "about", "more", "most", "amid", "how",
  "why", "what", "when", "who", "you", "your", "his", "her", "their", "our", "they", "we",
]);

function ageOf(published: string): string | null {
  if (published.trim() === "") return null;
  const parsed = Date.parse(published);
  if (Number.isNaN(parsed)) return published;
  return relativeTime(new Date(parsed).toISOString());
}

function toItem(row: ScrapeRow, state: HeadlineState): HeadlineItem {
  const headline = toHeadline(row);
  return {
    id: headline.key || headline.articleUrl || headline.title,
    headline: headline.title,
    source: headline.source,
    published: headline.published,
    age: ageOf(headline.published),
    url: headline.articleUrl,
    state,
  };
}

/** Ranks the outlets currently publishing on the topic. */
function outletsOf(rows: ScrapeRow[]): OutletActivity[] {
  const tally = new Map<string, { count: number; newest: string | null }>();

  for (const row of rows) {
    const { source, published } = toHeadline(row);
    const name = source.trim() === "" ? "Unattributed" : source;
    const existing = tally.get(name) ?? { count: 0, newest: null };
    const newest =
      existing.newest === null || (published !== "" && published > existing.newest)
        ? published || existing.newest
        : existing.newest;
    tally.set(name, { count: existing.count + 1, newest });
  }

  const total = rows.length || 1;
  return [...tally.entries()]
    .map(([name, value]) => ({
      name,
      headlines: value.count,
      share: value.count / total,
      newest: value.newest,
    }))
    .sort((a, b) => b.headlines - a.headlines || a.name.localeCompare(b.name));
}

/** Ranks the words carrying the topic's current coverage. */
function coverageOf(rows: ScrapeRow[]): Array<{ word: string; weight: number; count: number }> {
  const tally = new Map<string, number>();

  for (const row of rows) {
    const words = toHeadline(row)
      .title.toLowerCase()
      .replace(/[^a-z0-9\s-]/g, " ")
      .split(/\s+/)
      .filter((word) => word.length > 2 && !STOPWORDS.has(word));

    for (const word of new Set(words)) tally.set(word, (tally.get(word) ?? 0) + 1);
  }

  const ranked = [...tally.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, 14);

  const top = ranked[0]?.count ?? 1;
  return ranked.map((entry) => ({ ...entry, weight: entry.count / top }));
}

/**
 * Fallback content, used only when a topic has never been collected so the page still has
 * something honest to render. It is labelled in the UI wherever it appears, and it is never
 * mixed with real rows: a topic is either entirely real or entirely fallback.
 */
const FALLBACK_ROWS: ScrapeRow[] = [
  { key: "f1", headline_title: "Awaiting the first collect on this topic", source_or_site: "NewsPulse", published: "", article_url: "" },
  { key: "f2", headline_title: "Run a collect to populate this stream", source_or_site: "NewsPulse", published: "", article_url: "" },
  { key: "f3", headline_title: "Headlines, sources and coverage appear here", source_or_site: "NewsPulse", published: "", article_url: "" },
];

export function toTopicView(source: SourceSummary): TopicView {
  const isFallback = source.latestRows.length === 0;
  const rows = isFallback ? FALLBACK_ROWS : source.latestRows;
  const diff = source.latestDiff;

  const newKeys = new Set((diff?.added ?? []).map((row) => row.key));
  const shiftedKeys = new Set((diff?.changed ?? []).map((row) => row.key));

  const items = rows.map((row) =>
    toItem(row, newKeys.has(row.key) ? "new" : shiftedKeys.has(row.key) ? "active" : "active"),
  );

  // Departed stories are no longer in the latest snapshot, so they come from the diff.
  const dropped = (diff?.removed ?? []).map((row) => toItem(row, "dropped"));

  return {
    id: source.id,
    name: source.name,
    feedUrl: source.url,
    configured: source.configured,
    headlines: [...items, ...dropped],
    outlets: outletsOf(rows),
    totalHeadlines: isFallback ? 0 : source.latestRowCount,
    newCount: diff?.added.length ?? 0,
    droppedCount: diff?.removed.length ?? 0,
    shiftedCount: diff?.changed.length ?? 0,
    coverage: coverageOf(rows),
    health: source.health,
    latestRun: source.health.lastRunAt,
    diff,
    isFallback,
  };
}

/** Splits headlines into the given number of lanes, round robin so every lane stays full. */
export function toLanes(items: HeadlineItem[], laneCount: number): HeadlineItem[][] {
  const lanes: HeadlineItem[][] = Array.from({ length: laneCount }, () => []);
  items.forEach((item, index) => lanes[index % laneCount].push(item));
  return lanes.filter((lane) => lane.length > 0);
}
