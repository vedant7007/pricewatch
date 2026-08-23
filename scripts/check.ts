// Assert based self check for the pure parsing and diffing logic, run with "npm run check".

import assert from "node:assert/strict";
import { extractJsonDocument, toRows } from "@/lib/brightdata";
import { comparePlans } from "@/lib/compare";
import { headlineKey, toHeadline } from "@/lib/headline";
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

// comparePlans still works on the pricing shape, which stays supported.
const vercelPlans: ScrapeRow[] = [
  { key: "Pro", plan_name: "Pro", monthly_price: "$20" },
  { key: "Hobby", plan_name: "Hobby", monthly_price: "$0" },
];
const netlifyPlans: ScrapeRow[] = [
  { key: "Personal", plan_name: "Personal", price: "$9" },
  { key: "Free", plan_name: "Free", price: "$0" },
];
const paired = comparePlans(vercelPlans, netlifyPlans);
assert.deepEqual(paired.map((t) => [t.label, t.a?.name, t.b?.name]), [
  ["Entry", "Hobby", "Free"],
  ["Tier 2", "Pro", "Personal"],
]);
assert.equal(paired[0].cheaper, "equal");
assert.equal(paired[1].cheaper, "b");

// Headlines: the article url is the identity, because titles repeat and get reworded.
const story: ScrapeRow = {
  key: "https://news.google.com/rss/articles/abc",
  headline_title: "EU opens consultation on frontier model rules",
  source_or_site: "Reuters",
  published: "5 hours ago",
  article_url: "https://news.google.com/rss/articles/abc",
};
const headline = toHeadline(story);
assert.equal(headline.title, "EU opens consultation on frontier model rules");
assert.equal(headline.source, "Reuters");
assert.equal(headline.published, "5 hours ago");
assert.equal(headline.articleUrl, "https://news.google.com/rss/articles/abc");
assert.equal(headlineKey(story), "https://news.google.com/rss/articles/abc");
assert.equal(headlineKey({ headline_title: "no url here" }), "");

// A row whose published field was not extracted keeps everything else.
const degradedStory = toHeadline({ key: "u1", headline_title: "T", article_url: "u1" });
assert.equal(degradedStory.published, "");
assert.equal(degradedStory.title, "T");

// Every RSS envelope name unwraps to the same keyed rows, whichever the collector emits.
for (const envelope of ["items", "item", "entries", "entry", "articles"]) {
  const unwrapped = toRows([
    { [envelope]: [{ title: "T", link: "https://news.google.com/rss/articles/env" }] },
  ]);
  assert.equal(unwrapped?.length, 1, `envelope ${envelope} did not unwrap`);
  assert.equal(unwrapped?.[0].key, "https://news.google.com/rss/articles/env");
}

// RSS style collector output normalizes to url keyed rows.
const normalized = toRows([
  {
    items: [
      { title: "First story", source: "Reuters", pubDate: "Sun, 23 Aug 2026 10:00:00 GMT", link: "https://news.google.com/rss/articles/one" },
      { title: "Second story", source: "BBC", pubDate: "Sun, 23 Aug 2026 09:00:00 GMT", link: "https://news.google.com/rss/articles/two" },
    ],
  },
]);
assert.equal(normalized?.length, 2);
assert.equal(normalized?.[0].key, "https://news.google.com/rss/articles/one");
assert.equal(normalized?.[0].headline_title, "First story");
assert.equal(normalized?.[0].source_or_site, "Reuters");

// The live Google News shape: no link and no source field, both buried in the description.
const liveShape = toRows([
  {
    title: "Are We Thinking Correctly About AI Intelligence? - Quanta Magazine",
    publish_date: "2026-08-20T14:05:44.000Z",
    description:
      '<a href="https://news.google.com/rss/articles/ABC?oc=5" target="_blank">Are We Thinking Correctly</a>&nbsp;<font color="#6f6f6f">Quanta Magazine</font>',
    guid: "ABC",
  },
]);
assert.equal(liveShape?.length, 1);
assert.equal(liveShape?.[0].headline_title, "Are We Thinking Correctly About AI Intelligence?");
assert.equal(liveShape?.[0].source_or_site, "Quanta Magazine");
assert.equal(liveShape?.[0].published, "2026-08-20T14:05:44.000Z");
assert.equal(liveShape?.[0].article_url, "https://news.google.com/rss/articles/ABC?oc=5");
assert.equal(liveShape?.[0].key, "https://news.google.com/rss/articles/ABC?oc=5");
// The bulky description and guid are not carried into storage.
assert.equal(liveShape?.[0].description, undefined);

// With no description the guid still yields a url and the title still yields the outlet.
const guidOnly = toRows([{ title: "Alibaba launches placement - Reuters", guid: "XYZ", publish_date: "2026-08-23T04:47:00.000Z" }]);
assert.equal(guidOnly?.[0].article_url, "https://news.google.com/rss/articles/XYZ?oc=5");
assert.equal(guidOnly?.[0].source_or_site, "Reuters");
assert.equal(guidOnly?.[0].headline_title, "Alibaba launches placement");

// Non news shapes are untouched by the canonicalizer.
assert.deepEqual(toRows({ title: "Solo" }), [{ title: "Solo", key: "Solo" }]);

// A reworded headline on the same url is a change, not a removal plus an addition.
const before = snapshot("n1", [{ key: "u1", headline_title: "Chipmaker raises guidance", article_url: "u1" }], "2026-05-01T00:00:00.000Z");
const after = snapshot("n2", [{ key: "u1", headline_title: "Chipmaker raises full year guidance", article_url: "u1" }], "2026-05-02T00:00:00.000Z");
const reworded = diffSnapshots(before, after);
assert.equal(reworded.added.length, 0);
assert.equal(reworded.removed.length, 0);
assert.equal(reworded.changed.length, 1);
assert.equal(reworded.changed[0].changes[0].field, "headline_title");

// A story dropping off and a new one arriving are removal and addition.
const rotated = diffSnapshots(
  snapshot("n3", [{ key: "u1", headline_title: "Old", article_url: "u1" }], "2026-05-03T00:00:00.000Z"),
  snapshot("n4", [{ key: "u2", headline_title: "New", article_url: "u2" }], "2026-05-04T00:00:00.000Z"),
);
assert.deepEqual(rotated.added.map((r) => r.key), ["u2"]);
assert.deepEqual(rotated.removed.map((r) => r.key), ["u1"]);

// published dropping out of every row is a missing field, restoring it is a recovery.
const withPub = snapshot("n5", [{ key: "u1", headline_title: "T", published: "2 hours ago", article_url: "u1" }], "2026-05-05T00:00:00.000Z");
const withoutPub = snapshot("n6", [{ key: "u1", headline_title: "T", article_url: "u1" }], "2026-05-06T00:00:00.000Z");
assert.deepEqual(diffSnapshots(withPub, withoutPub).missingFields, ["published"]);
assert.deepEqual(diffSnapshots(withoutPub, withPub).recoveredFields, ["published"]);

console.log("check.ts: all assertions passed");
