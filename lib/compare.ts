// Aligns two providers' plans into comparable tiers by price rank.

import { parseNumeric } from "@/lib/diff";
import { PLAN_FIELDS, PRICE_FIELDS, fieldOf } from "@/lib/format";
import type { ScrapeRow } from "@/lib/types";

export interface ComparedPlan {
  /** The stable key the pipeline tracks this row by. */
  key: string;
  name: string;
  /** Raw price string exactly as the collector returned it, never reformatted. */
  price: string;
  numericPrice: number | null;
}

export interface ComparisonTier {
  /** One based rank, so tier 1 is the cheapest paid or free plan on each side. */
  rank: number;
  label: string;
  a: ComparedPlan | null;
  b: ComparedPlan | null;
  /** Null when the two sides cannot be compared numerically, for example "Custom" pricing. */
  cheaper: "a" | "b" | "equal" | null;
}

function toComparedPlan(row: ScrapeRow): ComparedPlan {
  const name = fieldOf(row, PLAN_FIELDS) ?? (row.key.trim() !== "" ? row.key : "unnamed");
  const price = fieldOf(row, PRICE_FIELDS) ?? "";
  return { key: row.key, name, price, numericPrice: price === "" ? null : parseNumeric(price) };
}

/**
 * Orders one provider's plans cheapest first. Plans with no parseable number, such as
 * "Custom" or "Contact us", sort last because they are almost always the top tier. Ties and
 * unpriced plans keep their original order so the result is stable.
 */
function byPriceRank(rows: ScrapeRow[]): ComparedPlan[] {
  return rows
    .map((row, index) => ({ plan: toComparedPlan(row), index }))
    .sort((left, right) => {
      const a = left.plan.numericPrice;
      const b = right.plan.numericPrice;
      if (a === null && b === null) return left.index - right.index;
      if (a === null) return 1;
      if (b === null) return -1;
      return a === b ? left.index - right.index : a - b;
    })
    .map((entry) => entry.plan);
}

/**
 * Pairs plans across two providers by price rank: cheapest against cheapest, next against
 * next, and so on. A free or zero cost plan therefore lands in tier 1 naturally, since it
 * sorts cheapest. Where one provider has more tiers than the other, the extra tiers are
 * returned unpaired rather than being forced against something unrelated.
 *
 * The limitation is deliberate and worth stating: price rank is a proxy for tier, not a
 * semantic match. Two providers that package features differently can rank the same price
 * against very different products, and a provider whose entry plan is paid will be paired
 * against a rival's free plan. This is a readable first pass, not a feature level mapping.
 */
export function comparePlans(aRows: ScrapeRow[], bRows: ScrapeRow[]): ComparisonTier[] {
  const a = byPriceRank(aRows);
  const b = byPriceRank(bRows);

  const tiers: ComparisonTier[] = [];
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const left = a[index] ?? null;
    const right = b[index] ?? null;

    let cheaper: ComparisonTier["cheaper"] = null;
    if (left !== null && right !== null && left.numericPrice !== null && right.numericPrice !== null) {
      if (left.numericPrice === right.numericPrice) cheaper = "equal";
      else cheaper = left.numericPrice < right.numericPrice ? "a" : "b";
    }

    tiers.push({
      rank: index + 1,
      label: index === 0 ? "Entry" : `Tier ${index + 1}`,
      a: left,
      b: right,
      cheaper,
    });
  }

  return tiers;
}
