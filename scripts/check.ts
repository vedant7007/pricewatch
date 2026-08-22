// Assert based self check for the pure parsing and diffing logic, run with "npm run check".

import assert from "node:assert/strict";
import { extractJsonDocument, toRows } from "@/lib/brightdata";
import { comparePlans } from "@/lib/compare";
import { collectorFields, diffSnapshots, parseNumeric } from "@/lib/diff";
import type { ScrapeRow, Snapshot } from "@/lib/types";

function snapshot(id: string, rows: ScrapeRow[], capturedAt: string): Snapshot {
  return { id, sourceId: "source-a", capturedAt, rows };
}

// extractJsonDocument: progress lines around and between the payload must not break parsing.
assert.deepEqual(extractJsonDocument('{"a":1}'), { a: 1 });
assert.deepEqual(
  extractJsonDocument('Triggering AI generation\nGenerating 42%\n[{"plan":"Pro"}]\nDone 100%'),
  [{ plan: "Pro" }],
);
assert.deepEqual(
  extractJsonDocument('progress { not json\n{"plan":"Pro { nested brace }","price":"$20/mo"}'),
  { plan: "Pro { nested brace }", price: "$20/mo" },
);
assert.deepEqual(extractJsonDocument('{"escaped":"a \\" } b"}'), { escaped: 'a " } b' });

// Malformed JSON and empty output return undefined, never a guess.
assert.equal(extractJsonDocument(""), undefined);
assert.equal(extractJsonDocument("Generating 42%"), undefined);
assert.equal(extractJsonDocument('{"plan": "Pro", '), undefined);
assert.equal(extractJsonDocument("{oops}"), undefined);

// toRows: bare arrays, envelopes and single objects all normalize to string fields with a key.
assert.deepEqual(toRows([{ plan: "Pro", price: 20 }]), [{ plan: "Pro", price: "20", key: "Pro" }]);
assert.deepEqual(toRows({ data: [{ name: "Free", price: null }] }), [{ name: "Free", price: "", key: "Free" }]);
assert.deepEqual(toRows({ title: "Solo" }), [{ title: "Solo", key: "Solo" }]);
assert.deepEqual(toRows([{ price: "$9" }]), [{ price: "$9", key: "" }]); // No identity field, flagged downstream.
assert.equal(toRows("not a row set"), null);

// Structured money objects flatten to a readable string instead of raw JSON.
assert.deepEqual(toRows([{ plan_name: "Pro", price: { value: 20, currency: "USD", symbol: "$" } }]), [
  { plan_name: "Pro", price: "$20", key: "Pro" },
]);
assert.deepEqual(toRows([{ plan_name: "Pro", price: { value: 20, currency: "EUR" } }]), [
  { plan_name: "Pro", price: "20 EUR", key: "Pro" },
]);

// Padding rows with no content at all are dropped, rows with content but no key are kept.
assert.deepEqual(toRows([{ plan_name: "Free", features: [] }, { features: [] }, { features: [] }]), [
  { plan_name: "Free", features: "[]", key: "Free" },
]);
assert.deepEqual(toRows([{ price: "$9", features: [] }]), [{ price: "$9", features: "[]", key: "" }]);

// Real collector shape: one page record wrapping the rows under a domain named field.
assert.deepEqual(
  toRows([
    {
      plans: [
        { plan_name: "Hobby", monthly_price: "$0", features: ["Automatic CI/CD"] },
        { plan_name: "Pro", monthly_price: "$20" },
      ],
      product_page_url: "https://vercel.com/pricing",
    },
  ]),
  [
    { plan_name: "Hobby", monthly_price: "$0", features: '["Automatic CI/CD"]', key: "Hobby" },
    { plan_name: "Pro", monthly_price: "$20", key: "Pro" },
  ],
);

// parseNumeric: price-like strings compare numerically, raw strings are kept by the caller.
assert.equal(parseNumeric("$20/mo"), 20);
assert.equal(parseNumeric("1,299 USD"), 1299);
assert.equal(parseNumeric("Free"), null);

assert.deepEqual(collectorFields([{ key: "Pro", price: "$20" }]), ["price"]);

// Baseline: no previous snapshot means everything is new and nothing is a change.
const first = snapshot("s1", [{ key: "Pro", price: "$20/mo", seats: "5" }], "2026-01-01T00:00:00.000Z");
const baseline = diffSnapshots(null, first);
assert.equal(baseline.isBaseline, true);
assert.equal(baseline.added.length, 1);
assert.equal(baseline.changed.length, 0);

// Identical snapshots produce an empty change set.
const same = diffSnapshots(first, snapshot("s2", first.rows, "2026-01-02T00:00:00.000Z"));
assert.deepEqual([same.added.length, same.removed.length, same.changed.length], [0, 0, 0]);

// A price change, a new row, a removed row and a dropped field in one pass.
const second = snapshot(
  "s3",
  [
    { key: "Pro", price: "$25/mo" },
    { key: "Team", price: "$99/mo" },
  ],
  "2026-01-03T00:00:00.000Z",
);
const changedDiff = diffSnapshots(first, second);
assert.deepEqual(changedDiff.changed, [
  { key: "Pro", changes: [{ field: "price", from: "$20/mo", to: "$25/mo", fromNumeric: 20, toNumeric: 25 }] },
]);
assert.deepEqual(changedDiff.added.map((row) => row.key), ["Team"]);
assert.deepEqual(changedDiff.missingFields, ["seats"]);
assert.deepEqual(changedDiff.recoveredFields, []);

// The field comes back on the next run.
const third = snapshot("s4", [{ key: "Pro", price: "$25/mo", seats: "5" }], "2026-01-04T00:00:00.000Z");
const recovered = diffSnapshots(second, third);
assert.deepEqual(recovered.recoveredFields, ["seats"]);
assert.deepEqual(recovered.removed.map((row) => row.key), ["Team"]);

// Focused diff test: one snapshot pair covering all five cases at once.
//   Pro       price changes  $20/mo -> $25/mo
//   Starter   removed
//   Team      added
//   seats     field goes missing (present on Pro before, absent after)
//   sla       field recovers (absent before, present after)
const beforeAll = snapshot(
  "d1",
  [
    { key: "Pro", price: "$20/mo", seats: "5" },
    { key: "Starter", price: "$5/mo", seats: "1" },
  ],
  "2026-02-01T00:00:00.000Z",
);
const afterAll = snapshot(
  "d2",
  [
    { key: "Pro", price: "$25/mo", sla: "99.9%" },
    { key: "Team", price: "$99/mo", sla: "99.9%" },
  ],
  "2026-02-02T00:00:00.000Z",
);
const fullDiff = diffSnapshots(beforeAll, afterAll);

assert.equal(fullDiff.isBaseline, false);
// 1. changed price, with both the old and the new raw string preserved.
assert.deepEqual(fullDiff.changed, [
  { key: "Pro", changes: [{ field: "price", from: "$20/mo", to: "$25/mo", fromNumeric: 20, toNumeric: 25 }] },
]);
// 2. added row.
assert.deepEqual(fullDiff.added.map((row) => row.key), ["Team"]);
// 3. removed row.
assert.deepEqual(fullDiff.removed.map((row) => row.key), ["Starter"]);
// 4. field that went missing.
assert.deepEqual(fullDiff.missingFields, ["seats"]);
// 5. field that recovered.
assert.deepEqual(fullDiff.recoveredFields, ["sla"]);

// Boundary A: identical snapshots yield an empty change set and no field movement.
const unchanged = diffSnapshots(beforeAll, snapshot("d3", beforeAll.rows, "2026-02-03T00:00:00.000Z"));
assert.deepEqual(
  [unchanged.added.length, unchanged.removed.length, unchanged.changed.length],
  [0, 0, 0],
);
assert.deepEqual([unchanged.missingFields, unchanged.recoveredFields], [[], []]);

// Boundary B: a null previous snapshot is a baseline, everything is new and nothing changed.
const firstEver = diffSnapshots(null, afterAll);
assert.equal(firstEver.isBaseline, true);
assert.deepEqual(firstEver.added.map((row) => row.key).sort(), ["Pro", "Team"]);
assert.deepEqual(
  [firstEver.changed.length, firstEver.removed.length, firstEver.missingFields.length, firstEver.recoveredFields.length],
  [0, 0, 0, 0],
);

// Price parsing: real change is flagged, formatting noise is not, raw strings survive both ways.
const realChange = diffSnapshots(
  snapshot("p1", [{ key: "Pro", price: "$20/mo" }], "2026-03-01T00:00:00.000Z"),
  snapshot("p2", [{ key: "Pro", price: "$25/mo" }], "2026-03-02T00:00:00.000Z"),
);
assert.equal(realChange.changed.length, 1);
assert.equal(realChange.changed[0].changes[0].from, "$20/mo");
assert.equal(realChange.changed[0].changes[0].to, "$25/mo");

const noise = diffSnapshots(
  snapshot("p3", [{ key: "Pro", price: "$20/mo" }], "2026-03-03T00:00:00.000Z"),
  snapshot("p4", [{ key: "Pro", price: "$20 / month" }], "2026-03-04T00:00:00.000Z"),
);
assert.equal(noise.changed.length, 0);

// Non numeric values fall back to exact string comparison, so wording changes still surface.
const wording = diffSnapshots(
  snapshot("p5", [{ key: "Enterprise", price: "Custom" }], "2026-03-05T00:00:00.000Z"),
  snapshot("p6", [{ key: "Enterprise", price: "Contact us" }], "2026-03-06T00:00:00.000Z"),
);
assert.equal(wording.changed.length, 1);

// Cosmetic formatting is not a price change, but keyless rows are counted.
const formatting = diffSnapshots(
  snapshot("s5", [{ key: "Pro", price: "$20/mo" }], "2026-01-05T00:00:00.000Z"),
  snapshot("s6", [{ key: "Pro", price: "$20.00 / mo" }, { key: "", price: "$1" }], "2026-01-06T00:00:00.000Z"),
);
assert.equal(formatting.changed.length, 0);
assert.equal(formatting.skippedRowCount, 1);

// comparePlans: pairing by price rank, not by input order.
const vercelPlans: ScrapeRow[] = [
  { key: "Pro", plan_name: "Pro", monthly_price: "$20" },
  { key: "Hobby", plan_name: "Hobby", monthly_price: "$0" },
  { key: "Enterprise", plan_name: "Enterprise", monthly_price: "Custom" },
];
const netlifyPlans: ScrapeRow[] = [
  { key: "Personal", plan_name: "Personal", price: "$9" },
  { key: "Free", plan_name: "Free", price: "$0" },
  { key: "Business", plan_name: "Business", price: "$19" },
];

const paired = comparePlans(vercelPlans, netlifyPlans);
assert.equal(paired.length, 3);
// Equal length lists pair by ascending price regardless of the order they arrived in.
assert.deepEqual(
  paired.map((tier) => [tier.label, tier.a?.name, tier.b?.name]),
  [
    ["Entry", "Hobby", "Free"],
    ["Tier 2", "Pro", "Personal"],
    ["Tier 3", "Enterprise", "Business"],
  ],
);
// A free plan lands in the entry tier on both sides, and equal prices report as equal.
assert.equal(paired[0].a?.numericPrice, 0);
assert.equal(paired[0].b?.numericPrice, 0);
assert.equal(paired[0].cheaper, "equal");
// Netlify is cheaper at tier 2, and an unpriced "Custom" plan cannot be compared.
assert.equal(paired[1].cheaper, "b");
assert.equal(paired[2].cheaper, null);
// Raw price strings survive untouched for display.
assert.equal(paired[1].a?.price, "$20");

// Unequal lengths leave the extra tiers unpaired rather than forcing a match.
const lopsided = comparePlans(vercelPlans, [{ key: "Solo", plan_name: "Solo", price: "$5" }]);
assert.equal(lopsided.length, 3);
assert.equal(lopsided[0].b?.name, "Solo");
assert.equal(lopsided[1].b, null);
assert.equal(lopsided[2].b, null);
assert.equal(lopsided[1].cheaper, null);
assert.deepEqual(comparePlans([], []), []);

console.log("check.ts: all assertions passed");
