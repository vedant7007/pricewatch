# NewsPulse

A live news headline tracker that treats scraper reliability as a first class signal.

**Live:** https://pricewatch-nu-one.vercel.app
**Repository:** https://github.com/vedant7007/pricewatch

NewsPulse watches a topic continuously through Google News, and on every run answers two questions instead of one: what changed in the coverage, and can this run be trusted. Stories that appeared, stories that dropped off, and headlines that were reworded are all reported by name. Underneath that, the health of the extraction itself is on screen, because the dangerous failure in scraping is not the crash, it is the run that succeeds while quietly losing a field.

The site at `/` is the live surface. The operator console lives at `/dashboard`.

## What it does

- Tracks two topics, each one a Google News RSS feed, collected through a single Bright Data Scraper Studio collector.
- Matches stories across runs by article url, so a reworded headline registers as a change on the same story rather than one story leaving and another arriving.
- Reports added, dropped and shifted stories, plus fields that vanished from every row and fields that came back.
- Measures field coverage against the most fields the collector has ever produced, which is what makes a silent field loss detectable.
- Ranks the outlets carrying the topic and the words carrying its coverage, both computed from the headlines actually collected.

Nothing on the page is invented. Values the data layer does not have, latency and uptime among them, are absent rather than fabricated.

## How Scraper Studio is used

NewsPulse writes no scraping logic of its own. No CSS selector, no XPath. Every field is extracted by a **Bright Data Scraper Studio** collector.

The collector was created by describing the wanted fields in plain language, roughly "one object per feed item with the headline title, the source, the publication time and the article url". Scraper Studio derives the extraction from that description. NewsPulse drives it from the **Bright Data CLI**:

```
npx -p @brightdata/cli bdata scraper run <collectorId> <feedUrl> --sync --pretty
```

That single call is the entire scraping surface of the project, and it lives in one file, `lib/brightdata.ts`.

One collector serves every topic, because it is defined by what the fields mean rather than by which query produced the feed. Adding a topic is a new feed url, not a new collector.

| Topic | Feed |
| --- | --- |
| Artificial Intelligence | https://news.google.com/rss/search?q=artificial+intelligence |
| Startups | https://news.google.com/rss/search?q=startups |

### Getting the collector to production

Worth recording, because it cost real time. A collector whose fix has been approved through `bdata scraper approve` does not necessarily serve that template on live runs. The published version only updated after using **Save to Production in the Scraper Studio web IDE**. A CLI only workflow reports success at every step while continuing to run the old template.

Two other things the live feed taught us, neither visible from the description:

- The collector returns `title`, `publish_date`, `description` and `guid`. There is no link field and no source field. The article url and the outlet are both inside the html of the description, and the outlet is also suffixed onto the title. `lib/headline.ts` canonicalizes all of that onto four fields before anything is stored.
- The async trigger rejects this collector with `422 output_schema_incompatible` because of a linked output schema mismatch, and the CLI exposes no override. Sync mode runs it correctly, so the spawn path passes `--sync`.

### Why a plain language description is the more durable design

A hand written selector encodes one version of one page. Redesign the page and it matches nothing, silently, and the failure looks like success. A Scraper Studio collector encodes intent: what the field means, not where it currently sits. That is structurally more durable, because it was never bound to one version of the markup.

It is not a guarantee, which is exactly why NewsPulse exists. No extraction layer, however it is specified, should be trusted to report its own health.

## The detection model

### The diff engine (`lib/diff.ts`)

Every collect is compared against the previous snapshot. The diff reports added rows, removed rows, changed fields with both raw values kept, missing fields, recovered fields, and a count of rows with no usable key, surfaced rather than silently dropped.

### Collector health (`lib/health.ts`)

- **Status**: ok, partial or failed. A run that parsed cleanly but returned zero rows is partial, not healthy.
- **Field coverage**: fields in the latest snapshot divided by the most fields ever seen for this collector.
- **Missing and recovered fields**, named explicitly.
- **Consecutive failures**, counted back from the newest run.

### The key insight

A collector returning three of its four fields still returns HTTP 200, still parses as valid JSON, and still has a normal row count. Nothing throws. The only evidence is that one column is now empty everywhere.

Because the reference is every field the collector has ever produced, a field dropping out mathematically cannot hide. Coverage falls below 100 percent, the state turns amber, and the exact field is named. When the next run returns it, coverage is restored and the recovery is reported too.

To be precise about what is demonstrated: NewsPulse **detects** degradation and recovery, reproducibly, through the Healthy, Degrade and Recover controls in the console. It does not repair a collector. It tells a person to.

## Architecture

| Component | Responsibility |
| --- | --- |
| `config/sources.ts` | Typed `Source[]`, one entry per topic, collector id and feed url read from the environment. |
| `lib/brightdata.ts` | The Scraper Studio integration point. Spawns the CLI, parses JSON out of noisy stdout, normalizes rows. |
| `lib/headline.ts` | Canonicalizes a raw feed item onto title, source, published and article url, keyed by the url. |
| `lib/diff.ts` | Snapshot comparison and field movement detection. |
| `lib/health.ts` | Collector health from run and snapshot history. |
| `lib/newsroom.ts` | Derives the live surface view models from the API payloads. |
| `lib/store.ts` | `SnapshotStore` interface with a JSON file implementation, the swap point for SQLite or Postgres. |
| `app/api/collect` | POST, runs one topic or all, saves a snapshot and a run record, returns the diff. |
| `app/api/sources` | GET, everything the UI needs per topic: latest run, rows, diff, health. |
| `app/api/history` | GET, snapshots reshaped into chartable points. |
| `app/page.tsx` | The live surface. |
| `app/dashboard` | The operator console. |

Windows note: the CLI is launched by running `npx-cli.js` under the current Node binary rather than the `npx.cmd` shim, because since the CVE-2024-27980 fix Node refuses to spawn a `.cmd` file without a shell. Arguments stay in an array so a url containing `&` cannot be mangled, and a timeout kills the whole process tree.

## Setup

### Prerequisites

- Node.js LTS, tested on 22.x.
- A Bright Data account with a Scraper Studio collector saved to production.
- The CLI authenticated once:

```
npx -p @brightdata/cli bdata login
```

### Configure

```
cp .env.local.example .env.local
```

```
NEWSPULSE_TOPIC_A_COLLECTOR_ID=your_collector_id
NEWSPULSE_TOPIC_A_NAME=Artificial Intelligence
NEWSPULSE_TOPIC_A_URL=https://news.google.com/rss/search?q=artificial+intelligence

NEWSPULSE_TOPIC_B_COLLECTOR_ID=
NEWSPULSE_TOPIC_B_NAME=Startups
NEWSPULSE_TOPIC_B_URL=https://news.google.com/rss/search?q=startups
```

Leaving topic B's collector id blank reuses topic A's collector against topic B's feed. `.env.local` is gitignored. Collector ids are never committed and never sent to the browser.

### Run

```
npm install
npm run dev        # http://localhost:3000
npm run check      # assert based self check of the parsing, diff and health logic
npm run build      # production build
```

Snapshots are written to `data/*.json`, which is gitignored. Delete that folder to start from a clean history.

**Stop the dev server before running a build.** Both use the same `.next` directory.

## Deploying

Live collection shells out to the Bright Data CLI, which cannot run inside a serverless function. A deployed build detects this and says so plainly rather than presenting stored data as a live collect.

A deployed instance therefore serves a committed snapshot from `fixtures/demo-snapshots.json` plus the demo controls. That fallback is read only, gated on `NEXT_PUBLIC_PRICEWATCH_DEMO=1`, and never activates locally, so an empty local store still shows the empty states that invite a first collect. Its timestamps are rebased onto the current clock at read time, so the committed file stays byte stable while the page still reads as recent.

Snapshots on a serverless host are written to the system temp directory, which is per instance and ephemeral. Set `PRICEWATCH_DATA_DIR` to point the store somewhere durable if you mount one.

## Platform feedback

Offered constructively, from building against Scraper Studio for a sustained stretch rather than a single happy path.

**The CLI self-heal flow does not publish.** `bdata scraper heal` previews a correct fix, and `bdata scraper approve` reports `status: done`, but live runs afterwards return the pre-heal output unchanged. Reproduced three times across two independent collectors, including one built minutes earlier with no prior heal history. Publishing appears to require the Save to Production step in the web IDE that the CLI flow does not perform, so a CLI only workflow silently keeps running the old template while every command reports success.

**Generated templates can report success while emitting unusable values.** On a job board target, a generated collector returned the correct record count and correct per record urls, but every extracted field arrived as the string `[object Object]`. A follow up build returned the same structure with empty arrays. Both reported `status: done`.

**Requested fields can be silently dropped at generation time.** Across several collectors, fields named as required in the create description never appeared in output, while sibling fields from the same description extracted correctly.

None of this blocked the project, because the reliability model in NewsPulse is precisely what makes these failures visible rather than silent. It is worth reporting because the failure modes are quiet ones: every command returns success.

## AI assistance disclosure

This project was built primarily using **Claude Code** as an AI coding assistant.

All generated code was reviewed and verified phase by phase rather than accepted wholesale. Each phase had an explicit verification step run before moving on: builds and type checks, an assert based self check suite, real API calls against the live collector, and inspection of the rendered output. Several defects were caught and fixed during that review, including a data loss bug where a corrupt store file was read as empty and then overwritten, a chart that plotted an article url because a number could be parsed out of it, and an ephemeral storage problem that made the deployed instance non deterministic.

The author understands and can explain every technical decision in this repository, including the Windows spawn path, the canonicalization of the feed shape, the diff and coverage models, and the store's failure semantics.

## Tech stack

Next.js 15 (App Router), React 19, TypeScript in strict mode, Tailwind CSS v4 with a token driven theme, recharts, sonner. Bright Data Scraper Studio and the Bright Data CLI for all extraction. JSON file persistence behind a swappable repository interface, no native dependencies.
