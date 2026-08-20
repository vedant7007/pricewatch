# PriceWatch, submission description

_Into the Scrape-Verse (Bright Data + WeMakeDevs)_

## Short version (for a one-line or tweet-length field)

PriceWatch tracks competitor pricing across providers over time and makes scraper reliability a first class signal, so a silently broken extractor is a visible event instead of bad data nobody noticed.

## The problem

Pricing pages change constantly, and the scrapers pointed at them break quietly. The dangerous failure is not the crash, it is the near miss: a redesigned page still returns HTTP 200, the scraper still returns valid JSON, row counts still look normal, and one field is now empty on every row. Nothing throws. No alert fires. A pricing team keeps making decisions on a column that stopped being extracted three weeks ago.

Every competitive intelligence tool shows you what a competitor charges. Almost none of them tell you whether the number can be trusted.

## What PriceWatch does

PriceWatch tracks multiple public pricing pages over time and, on every run, answers two questions rather than one:

1. **What changed?** Added plans, removed plans, and changed field values, each with the old and the new value preserved.
2. **Can this run be trusted?** Collector status, field coverage against the historical maximum, which fields went missing, which came back, and how many runs have failed in a row.

The dashboard puts the second question first. The Collector Health card is the largest panel on the page, not a status dot hidden in a footer.

## How Bright Data Scraper Studio powers it

PriceWatch contains no scraping logic. Not one CSS selector, not one XPath. Every field on every tracked page is extracted by a Bright Data Scraper Studio collector.

Each collector is built in Scraper Studio by describing the wanted fields in plain language, for example "the plan name, the monthly price, the billing period, and the list of included features". Scraper Studio derives the extraction from that description. PriceWatch invokes it through the Bright Data CLI:

```
npx -p @brightdata/cli bdata scraper run <collectorId> <url> --pretty
```

That call is the entire scraping surface of the project and lives in a single file, `lib/brightdata.ts`.

**Why that design is the whole point.** A hand written selector encodes one version of one page. Redesign the page and the selector matches nothing, silently. A Scraper Studio collector encodes intent: what the field *means*, not where it currently sits in the DOM. When the page changes structure, Scraper Studio re-derives extraction from the description rather than failing outright. The scraper heals because the instruction was never bound to the markup.

Two collectors run live against Vercel pricing and Netlify pricing. Getting real collector output through the pipeline drove several fixes that only appear with real data: one collector nests its rows under a domain named field rather than a generic envelope, one returns money as a structured object rather than a string, and one pads its output with empty rows. All three are handled in normalization.

## The self-healing and reliability architecture

**Diff engine (`lib/diff.ts`).** Rows are matched across runs by a stable key derived from the plan name, so a plan moving position on the page is not a change. The diff reports added rows, removed rows, changed fields with both raw values, missing fields, recovered fields, and a count of rows that had no usable key rather than dropping them silently.

Price comparison is numeric but never destructive. The raw string is always stored and displayed; comparison parses a number out of it. So `$20/mo` versus `$20 / month` is formatting noise and not reported, while `$20/mo` versus `$25/mo` is a real change. Values with no number, such as `Custom` or `Free`, fall back to exact string comparison so wording changes still surface.

**Collector Health (`lib/health.ts`).** Field coverage is the fields in the latest snapshot divided by the most fields ever seen for that source. The reference being the historical maximum is what makes silent degradation detectable: a field that quietly stops being extracted drags coverage below 100 percent instead of just disappearing. Status distinguishes ok, partial (parsed cleanly but returned nothing) and failed, and consecutive failures are counted back from the newest run.

**What the judge sees.** Drop a field and the health card turns amber, the badge reads DEGRADED, coverage falls to 75 percent, and a chip names the exact missing field. Restore it and a RECOVERED chip appears, coverage returns to 100 percent, and the accompanying price change flows into both the changes feed and the history chart. The failure and the recovery are both events, not something noticed later in a stale spreadsheet.

## Technical excellence

- TypeScript in strict mode. No `any` on any exported signature. Results and errors are discriminated unions, so a failed collect is a value to handle rather than an exception to catch.
- A failing collector never takes down a run. Failures are recorded as run records and the loop continues to the next source.
- Windows-safe process spawning. Since the CVE-2024-27980 fix Node refuses to spawn `.cmd` files without a shell, so the CLI is launched by running `npx-cli.js` with the current Node binary. Arguments are passed as an array, so a url with `&` or a query string cannot be mangled by a shell, and a timeout kills the entire process tree rather than orphaning the real worker behind the npx wrapper.
- CLI output parsing does not assume stdout is JSON. It scans for the first balanced JSON document, so interleaved progress lines and percentage counters are ignored, and returns a truncated raw snippet on failure rather than guessing at partial data.
- Persistence is a JSON file store behind a `SnapshotStore` interface, deliberately the swap point for SQLite or Postgres. No native dependencies, nothing requiring node-gyp.
- The store fails loudly rather than destructively. An unparseable data file raises instead of being read as empty, because reading it as empty would let the next append overwrite and destroy the entire history. Writes go through a temp file and rename so a crash cannot truncate history.
- An assert based self check (`npm run check`) covers the JSON extraction, row normalization, price parsing, and every diff case including field loss and recovery.

## UI and UX

A dark, token driven control room theme. Layered surfaces, a three step text hierarchy, one accent color used sparingly, and semantic status colors that are never the only signal: every status pairs a color with an icon and a word.

All numbers, prices, ids and timestamps are set in a monospace face with tabular figures, so columns align and values do not jitter when a panel refreshes. Every panel has three explicit states: a themed skeleton while loading, a guiding empty state before the first collect, and an inline error with retry. No panel can render blank.

Accessibility was built in rather than retrofitted: semantic landmarks, labelled controls, aria labels on icon-only buttons, visible focus rings, and a progressbar role on the coverage meter. Motion is subtle and fully disabled under `prefers-reduced-motion`.

The layout is a three column grid on desktop that collapses to a single readable column on a phone. Two real layout bugs were found and fixed by measuring at a 392 pixel viewport rather than assuming.

## Clean code

Every file opens with a one line statement of its single responsibility. Comments explain why, not what, and the non-obvious ones are documented where the surprise lives: why the argument array must not be a concatenated string, why `min-w-0` is load bearing on a grid item, why a corrupt store file must throw. Deliberate simplifications are marked with their known ceiling and upgrade path. Work is committed in reviewable phases with messages that explain the reasoning, not just the change.

## Demo mode

The dashboard ships a clearly labelled DEMO MODE strip with Healthy, Degrade and Recover. Each step rebuilds the source's history from a fixed sequence, so the buttons can be pressed in any order and produce an identical result on every take. It exists so the reliability story can be shown on demand in under fifteen seconds instead of waiting for a real page to break.

## Tech stack

Next.js 15 (App Router), React 19, TypeScript strict, Tailwind CSS v4, shadcn/ui restyled onto a custom token system, recharts, sonner. Bright Data Scraper Studio and the Bright Data CLI for all extraction. JSON file persistence behind a swappable repository interface.

## Honest note on the deployed link

Live collection shells out to the Bright Data CLI, which cannot run in a serverless function. The deployed build says so plainly rather than pretending, and the demo controls carry the reliability story there. Live collection against the real Scraper Studio collectors runs locally, and that is what the video shows.
