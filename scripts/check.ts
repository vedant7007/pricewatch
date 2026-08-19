// Assert based self check for the pure parsing and diffing logic, run with "npm run check".

import assert from "node:assert/strict";
import { extractJsonDocument, toRows } from "@/lib/brightdata";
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

// Cosmetic formatting is not a price change, but keyless rows are counted.
const formatting = diffSnapshots(
  snapshot("s5", [{ key: "Pro", price: "$20/mo" }], "2026-01-05T00:00:00.000Z"),
  snapshot("s6", [{ key: "Pro", price: "$20.00 / mo" }, { key: "", price: "$1" }], "2026-01-06T00:00:00.000Z"),
);
assert.equal(formatting.changed.length, 0);
assert.equal(formatting.skippedRowCount, 1);

console.log("check.ts: all assertions passed");
