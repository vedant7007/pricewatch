// Declares the pricing pages PriceWatch tracks, one Bright Data collector per source.

import type { Source } from "@/lib/types";

/**
 * Expected keys in .env.local (copy .env.local.example and fill in real values):
 *
 *   PRICEWATCH_SOURCE_A_COLLECTOR_ID=c_xxxxxxxxxxxxxxxxxxxxxx
 *   PRICEWATCH_SOURCE_A_URL=https://example.com/pricing
 *   PRICEWATCH_SOURCE_B_COLLECTOR_ID=c_yyyyyyyyyyyyyyyyyyyyyy
 *   PRICEWATCH_SOURCE_B_URL=https://competitor.example.com/pricing
 *
 * The collector IDs come from Bright Data Scraper Studio. Add more entries here to
 * track more sources, the whole app is written against the array, not a single source.
 */
export const sources: Source[] = [
  {
    id: "source-a",
    name: process.env.PRICEWATCH_SOURCE_A_NAME ?? "Source A",
    collectorId: process.env.PRICEWATCH_SOURCE_A_COLLECTOR_ID ?? "",
    url: process.env.PRICEWATCH_SOURCE_A_URL ?? "",
  },
  {
    id: "source-b",
    name: process.env.PRICEWATCH_SOURCE_B_NAME ?? "Source B",
    collectorId: process.env.PRICEWATCH_SOURCE_B_COLLECTOR_ID ?? "",
    url: process.env.PRICEWATCH_SOURCE_B_URL ?? "",
  },
];

export function getSource(id: string): Source | undefined {
  return sources.find((source) => source.id === id);
}
