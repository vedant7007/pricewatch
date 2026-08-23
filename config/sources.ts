// Declares the news topics NewsPulse tracks, one Google News RSS feed per topic.

import type { Source } from "@/lib/types";

/**
 * Expected keys in .env.local (copy .env.local.example and fill in real values):
 *
 *   NEWSPULSE_TOPIC_A_COLLECTOR_ID=c_xxxxxxxxxxxxxxxxxxxxxx
 *   NEWSPULSE_TOPIC_A_NAME=Artificial Intelligence
 *   NEWSPULSE_TOPIC_A_URL=https://news.google.com/rss/search?q=artificial+intelligence
 *   NEWSPULSE_TOPIC_B_COLLECTOR_ID=c_xxxxxxxxxxxxxxxxxxxxxx
 *   NEWSPULSE_TOPIC_B_NAME=Startups
 *   NEWSPULSE_TOPIC_B_URL=https://news.google.com/rss/search?q=startups
 *
 * Topic B currently reuses topic A's collector id with a different query url. That works
 * because the collector is defined by what the feed fields mean rather than by which query
 * produced the feed, so one collector serves every topic. Each topic keeps its own env key
 * so they can diverge later without touching this file.
 */
const TOPIC_A_COLLECTOR = process.env.NEWSPULSE_TOPIC_A_COLLECTOR_ID ?? "";

export const sources: Source[] = [
  {
    id: "topic-ai",
    name: process.env.NEWSPULSE_TOPIC_A_NAME ?? "Artificial Intelligence",
    collectorId: TOPIC_A_COLLECTOR,
    url:
      process.env.NEWSPULSE_TOPIC_A_URL ??
      "https://news.google.com/rss/search?q=artificial+intelligence",
  },
  {
    id: "topic-startups",
    name: process.env.NEWSPULSE_TOPIC_B_NAME ?? "Startups",
    collectorId: process.env.NEWSPULSE_TOPIC_B_COLLECTOR_ID ?? TOPIC_A_COLLECTOR,
    url: process.env.NEWSPULSE_TOPIC_B_URL ?? "https://news.google.com/rss/search?q=startups",
  },
];

export function getSource(id: string): Source | undefined {
  return sources.find((source) => source.id === id);
}
