# NewsPulse

**Scrapers do not crash when a site changes. They return a 200, valid JSON, a normal row count, and one silently missing column, and nobody notices until the data is already wrong.** NewsPulse is a live news headline tracker that treats that failure mode as the product: it watches a topic through Google News, reports what appeared, what dropped off and what was reworded, and makes the health of the extraction itself a first class, on screen signal.

---

## Potential impact

Every news tool tells you what is being said. Almost none tell you whether the feed you are reading is still complete.

The dangerous failure in scraping is not the crash, it is the near miss. A page gets redesigned, the scraper still succeeds, row counts still look right, and one field is quietly empty on every row. No exception, no alert. A monitoring team keeps reading a feed that stopped carrying publication times three weeks ago, and the first sign of trouble is a decision made on partial coverage.

NewsPulse answers two questions on every run instead of one:

1. **What changed?** Stories that appeared, stories that dropped off, and headlines that were reworded, each with the old and new value preserved.
2. **Can this run be trusted?** Collector status, field coverage against the historical maximum, which fields vanished, which came back, and how many runs have failed in a row.

The dashboard puts the second question first. The Collector Health card is the largest panel on the page, not a status dot in a footer.

---

## Creativity and innovation

News aggregation is a familiar shape. The novel part is what NewsPulse measures.

Instead of monitoring uptime or HTTP status, it monitors **field level extraction health over time**, borrowing the observability idea of measuring a signal against its own history and applying it to scraping. The specific move that makes silent failure detectable is comparing each run's field set against every field the collector has *ever* produced, rather than against a schema someone declared up front. No schema to maintain, no configuration to drift, and a field that quietly stops being extracted immediately shows up as a coverage drop with the field named.

The second idea is treating recovery as a first class event. Most tools report errors and stop there. NewsPulse reports the return: when a field comes back, that is a labelled RECOVERED event on screen, so both halves of an incident are visible rather than only the failure.

---

## How Scraper Studio is used

**NewsPulse contains no scraping logic. Not one CSS selector, not one XPath.** Every field is extracted by a Bright Data Scraper Studio collector.

One collector serves every tracked topic, because it is defined by what the fields mean rather than by which query produced the feed:

| Topic | Feed |
| --- | --- |
| Artificial Intelligence | https://news.google.com/rss/search?q=artificial+intelligence |
| Startups | https://news.google.com/rss/search?q=startups |

It was created by describing the wanted fields **in plain language**, roughly "one object per feed item with the headline title, the source, the publication time and the article url". Scraper Studio derives the extraction from that description. NewsPulse drives it from the Bright Data CLI:

```
npx -p @brightdata/cli bdata scraper run <collectorId> <feedUrl> --sync --pretty
```

The CLI returns structured JSON on stdout. That single call is the entire scraping surface of the project and it lives in one file, `lib/brightdata.ts`. Collector ids and tokens live only in a gitignored `.env.local`, are never committed, and are never sent to the browser.

### Why the plain-language description is the more durable design

A hand written selector encodes one version of one page. Redesign the page and the selector matches nothing, silently, and the failure looks like success.

A Scraper Studio collector encodes **intent**: what the field *means*, not where it currently sits in the DOM. That is a structurally more durable instruction, because it was never bound to one version of the markup. It is also not a guarantee, which is exactly why NewsPulse exists: no extraction layer, however it is specified, should be trusted to report its own health. NewsPulse is the layer that verifies it, recording what each run actually produced, comparing it against every previous run, and reporting when a field stops appearing and when it returns. The claim is not that extraction never breaks, it is that when extraction breaks you find out immediately and by name.

Real collector output drove real engineering, and getting this collector to production surfaced three things the description does not reveal. Publishing needed the **Save to Production** step in the Scraper Studio web IDE, because the CLI heal and approve flow reports success while continuing to serve the old template. The live feed returns `title`, `publish_date`, `description` and `guid`, with no link field and no source field, so the article url and the outlet both have to be recovered from the html of the description. And the async trigger rejects this collector with `422 output_schema_incompatible`, so the spawn path runs it in sync mode.

---

## Reliability and self-healing

### The diff engine (`lib/diff.ts`)

Every collect is compared against the previous snapshot for that source. The diff reports **added rows**, **removed rows**, **changed fields** with both raw values preserved, **missing fields**, **recovered fields**, and a count of **skipped rows** that had no usable key, surfaced rather than silently dropped.

Stories are matched by article url rather than by title, because titles repeat across outlets and get lightly reworded between runs. That choice is what lets a rewritten headline register as a change on the same story instead of one story leaving and another arriving.

### The Collector Health model (`lib/health.ts`)

- **Status**: `ok`, `partial`, or `failed`. A run that parsed cleanly but returned zero rows is `partial`, not healthy.
- **Field coverage**: fields in the latest snapshot divided by the most fields ever seen for that source.
- **Missing and recovered fields**, named explicitly so an operator knows exactly which part of the extraction moved.
- **Consecutive failures**, counted back from the newest run until the first that did not fail.

### The key insight

**Coverage against the historical maximum is how silent field loss becomes detectable.** A collector returning three of its four fields still returns HTTP 200 and still parses as valid JSON. Nothing throws. The only evidence is that one column is now empty everywhere.

Because the reference is every field the collector has ever produced, a field dropping out mathematically cannot hide. Coverage falls below 100 percent, the health card turns amber with a DEGRADED badge, and a chip names the exact field. When the next run returns it, a RECOVERED chip appears and coverage returns to 100 percent. The failure and the recovery are both visible events rather than something discovered weeks later in a stale spreadsheet.

To be clear about what is demonstrated: the on screen Degrade and Recover controls reproduce a field loss and its recovery deterministically, so the detection behaviour can be shown repeatably and identically on every run. That detection is the claim, and it is real. NewsPulse does not repair a collector, it tells you the moment one stops returning what it used to.

---

## Technical excellence

The genuinely hard problems, all solved and all verifiable in the repo:

- **Windows safe process spawning.** Since the CVE-2024-27980 fix, Node refuses to spawn `.cmd` files without a shell, so the obvious `npx` call fails with `EINVAL`. NewsPulse runs `npx-cli.js` directly with the current Node binary: no shell, so the argument array passes through verbatim and a URL containing `&` or a query string cannot be mangled. A quoted shell path remains as fallback.
- **Process tree termination on timeout.** Killing the `npx` wrapper leaves the real worker running, so timeouts shell out to `taskkill /T` and always resolve a typed error rather than hanging.
- **Balanced JSON extraction from noisy CLI output.** stdout interleaves progress lines and percentage counters with the payload, so the parser scans for the first *balanced* JSON document with string and escape awareness rather than calling `JSON.parse(stdout)`. On failure it returns a truncated raw snippet instead of guessing at partial data.
- **Corruption safe persistence.** An unparseable data file throws loudly instead of being read as empty, because reading it as empty would let the next append overwrite and destroy the entire history. Writes go through a temp file plus atomic rename so a crash cannot truncate history. A UTF-8 byte order mark is tolerated.
- **Fully typed error handling.** TypeScript strict mode with no `any` on any exported signature. Results are discriminated unions, so a failed collect is a value to handle rather than an exception to catch, and one failing collector never stops the others.
- **Honest degradation.** On a serverless host, where the CLI cannot run, the app says so plainly instead of presenting stored data as a live scrape.
- **An assert based self check** (`npm run check`) covering JSON extraction, row normalization, price parsing, every diff case including field loss and recovery, and the tier comparison.

---

## What the structured output powers

The JSON coming back from Scraper Studio drives a full product surface:

- **Live headline field**: four lanes carrying the real scraped stories at different speeds, each marked new, active or dropped from the real diff, each linking out to the article.
- **Coverage and outlets**: word prominence is real frequency across the current headlines, outlet prominence is real share of coverage. Both are computed, neither is authored.
- **Change feed**: what the last run added, dropped and reworded, with the old wording struck through beside the new.
- **Collector Health**: the reliability story, described above, on both the live surface and the operator console at `/dashboard`.

---

## Platform feedback

Offered constructively, from building against Scraper Studio for a sustained stretch rather than a single happy path.

**The CLI self-heal flow does not publish.** `bdata scraper heal` previews a correct fix, and `bdata scraper approve` reports `status: done`, but live runs afterwards return the pre-heal output unchanged. Reproduced three times across two independent collectors, including one built minutes earlier with no prior heal history. In each case the preview contained exactly the requested fields and the published template did not change. Publishing a healed template appears to require a Save to Production step in the Scraper Studio web IDE that the CLI flow does not perform, so a CLI-only workflow silently ends up running the old template while every command reports success. Surfacing that required step in the `approve` output, or performing it, would close the gap.

**Generated templates can report success while emitting unusable values.** On a job board target, a generated collector returned the correct record count and correct per record urls, but every extracted field arrived as the string `[object Object]`. A follow up build on the same page returned the same structure with empty arrays instead. Both builds reported `status: done`.

**Requested fields can be silently dropped at generation time.** Across several flight collectors, `departure_time` and `arrival_time` were named as required in the create description and never appeared in output, while sibling fields from the same description extracted correctly.

None of this blocked the project, because the reliability model in NewsPulse is precisely what makes these failures visible rather than silent. It is worth reporting because the failure modes are quiet ones: every command returns success.

## AI assistance disclosure

This project was built primarily using **Claude Code** as an AI coding assistant.

All generated code was reviewed and verified phase by phase rather than accepted wholesale. Each phase had an explicit verification step run before moving on: builds and type checks, an assert based self check suite, real API calls against the live collectors, and browser verification of the UI. Several defects were caught and fixed during that review, including a data loss bug where a corrupt store file was read as empty and then overwritten, a chart that plotted an article url because a number could be parsed out of it, and an ephemeral storage problem that made the deployed instance non deterministic.

The author understands and can explain every technical decision in this repository, including the Windows spawn path, the diff and coverage models, the store's failure semantics, and the tier comparison heuristic and its limitations.

---

## Links

- **Live demo:** https://pricewatch-nu-one.vercel.app
- **Repository:** https://github.com/vedant7007/pricewatch
- **Demo video:** `PENDING, fill in after recording`

Note on the live demo: live collection shells out to the Bright Data CLI, which cannot run inside a serverless function, so the deployed instance says so plainly and serves a deterministic recorded snapshot instead. Use the DEMO MODE controls in /dashboard to walk Healthy, Degrade and Recover. The video shows live collection running against the real collector locally.

---

## Tech stack

Next.js 15 (App Router), React 19, TypeScript strict mode, Tailwind CSS v4 with a custom token driven theme, recharts, sonner. Bright Data Scraper Studio and the Bright Data CLI for all extraction. JSON file persistence behind a swappable repository interface, no native dependencies.
