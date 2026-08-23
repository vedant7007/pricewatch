# NewsPulse

A live news headline tracker that treats scraper reliability as a first class signal.

NewsPulse tracks Google News headlines on a topic over time, detects which stories appeared, dropped off or were reworded between runs, and shows how healthy the underlying extraction is while it does so. Most scraping dashboards go quiet when extraction silently degrades. NewsPulse makes that degradation visible: if a field stops being extracted the dashboard says so, and when it comes back it says that too.

It shares its engine with PriceWatch, the pricing tracker this project grew out of. The diff, the Collector Health model, the coverage-against-history measure, the store and the Windows safe spawn path are unchanged, only the domain shape and the labels differ.

## How Scraper Studio is used

PriceWatch writes no scraping logic of its own. Every field on every tracked page is extracted by a **Bright Data Scraper Studio** collector.

Each collector is created in Scraper Studio by describing the wanted fields in plain language, for example "the plan name, the monthly price, the billing period, and the list of included features". Scraper Studio derives the extraction logic from that description. PriceWatch then invokes the collector through the **Bright Data CLI**:

```
npx -p @brightdata/cli bdata scraper run <collectorId> <url> --pretty
```

The CLI returns structured JSON on stdout. PriceWatch parses it, normalizes it into rows, and stores a snapshot. That single call is the entire scraping surface of this project, and it lives in one file, `lib/brightdata.ts`.

**Why the plain-language description is what makes self-healing possible.** A hand written CSS selector encodes one specific version of one specific page. When the page is redesigned the selector matches nothing and the scraper breaks silently. A Scraper Studio collector instead holds an intent: what the field *means*, not where it currently sits in the DOM. When a pricing page changes structure, Scraper Studio re-derives extraction from that description rather than failing outright. The scraper heals because the instruction was never tied to the markup in the first place.

PriceWatch is the layer that proves this is working. It records what each run actually produced, compares it against every previous run, and reports when a field stops appearing and when it returns.

One collector serves every topic, because it is defined by what the feed fields mean rather than by which query produced the feed:

| Topic | Feed tracked |
| --- | --- |
| Artificial Intelligence | https://news.google.com/rss/search?q=artificial+intelligence |
| Startups | https://news.google.com/rss/search?q=startups |

Google News RSS was chosen because it is pre structured XML. Fetched raw it returns 100 item elements, each carrying title, source, pubDate and link, with no rendering and no anti bot handling required.

Collector ids and any API token live only in `.env.local`, which is gitignored. They are never committed and never sent to the browser.

## Self-healing and reliability

### The diff engine

Every collect is compared against the previous snapshot for that source (`lib/diff.ts`). The diff reports:

- **Added rows**, plans that appeared since the last run.
- **Removed rows**, plans that were present before and are gone now.
- **Changed fields**, with both the old and the new raw value preserved.
- **Missing fields**, present in the previous snapshot and absent from this one.
- **Recovered fields**, absent last time and present again now.
- **Skipped rows**, rows with no stable key, counted rather than silently dropped.

Rows are matched across runs by a stable key derived from the plan name, so a plan can move position on the page without registering as a change.

Price comparison is numeric but never destructive. The raw string is always what gets stored and displayed. Comparison parses a number out of it, so `$20/mo` versus `$20 / month` is treated as formatting noise, while `$20/mo` versus `$25/mo` is a real change. Values with no number, such as `Custom` or `Free`, fall back to exact string comparison so wording changes still surface.

### The Collector Health model

`lib/health.ts` turns run history into the numbers on the health card:

- **Last status**, one of ok, partial or failed. A run that parsed cleanly but returned zero rows is partial, not healthy.
- **Field coverage**, the fields seen in the latest snapshot divided by the most fields ever seen for that source, as a percentage. The reference is every field the collector has *ever* produced, so a field that quietly stops being extracted lowers coverage instead of disappearing without a trace.
- **Missing fields** and **recovered fields**, named explicitly so the operator knows which part of the extraction moved.
- **Consecutive failures**, counted back from the newest run until the first one that did not fail.

### How missing-field detection surfaces degradation

This is the mechanism that catches the failure mode most scrapers hide. A collector that returns three of its four fields still returns HTTP 200 and still parses as valid JSON. Nothing throws. Row counts look fine. The only evidence is that one column is now empty everywhere.

PriceWatch compares the field set of each snapshot against the historical maximum. When a field drops out, coverage falls below 100 percent, the health card turns amber with a DEGRADED badge, and a warning chip names the exact field. When the next collect returns that field again, a RECOVERED chip appears and coverage returns to 100 percent. The failure and the recovery are both visible events rather than something noticed weeks later in a stale spreadsheet.

## Architecture

| Component | Responsibility |
| --- | --- |
| `config/sources.ts` | Typed `Source[]`, one entry per tracked page, collector id and url read from the environment. |
| `lib/brightdata.ts` | The Scraper Studio integration point. Spawns the Bright Data CLI, parses JSON out of noisy stdout, normalizes rows. |
| `lib/store.ts` | `SnapshotStore` interface with a JSON file implementation. This interface is the swap point for SQLite or Postgres. |
| `lib/diff.ts` | Snapshot comparison, price parsing, field movement detection. |
| `lib/health.ts` | Collector health from run and snapshot history. |
| `lib/format.ts` | Display helpers, relative time and field lookup. |
| `app/api/collect` | POST, runs one source or all of them, saves a snapshot and a run record, returns the diff. Failures are recorded and skipped over, never thrown. |
| `app/api/sources` | GET, everything the dashboard needs per source: latest run, latest rows, latest diff, health. |
| `app/api/history` | GET, snapshots reshaped into chartable points, one series per plan. |
| `app/api/dev/scenario` | Stages the deterministic demo sequence. Off by default in a production build, and deliberately enabled on the deployed demo instance with `NEXT_PUBLIC_PRICEWATCH_DEMO=1` so judges can walk the reliability story. Returns 404 whenever that flag is unset. |
| `lib/headline.ts` | Maps a stored row onto the headline shape, keyed by article url. |
| `app/page.tsx` and `components/` | Dashboard shell and the panels: collector health, headlines table, trend chart, changes feed. |

Windows note: the CLI is spawned by running `npx-cli.js` with the current Node binary rather than the `npx.cmd` shim, because Node refuses to spawn `.cmd` files without a shell. Arguments are passed as an array so urls containing `&` or a query string cannot be mangled, and a timeout kills the whole process tree.

## Setup and run

### Prerequisites

- Node.js LTS (tested on 22.x).
- A Bright Data account with at least one Scraper Studio collector.
- The Bright Data CLI authenticated once on the machine:

```
npx -p @brightdata/cli bdata login
```

The spawned collector runs inherit that session. `BRIGHTDATA_API_TOKEN` is optional and only needed in environments without a stored login.

### Configure sources

Copy the example file and fill in your own collector ids:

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

Leaving topic B's collector id blank reuses topic A's collector against topic B's feed url.

`.env.local` is gitignored. Never commit real collector ids or tokens. To track more than two pages, add entries to `config/sources.ts`, the whole app is written against the array rather than a single source.

### Activating live collection

Until a published collector id is present, the dashboard runs on the committed fixture and the demo controls. To switch it to live headlines:

1. **Build the collector.** In Scraper Studio, or with the CLI, create a collector on the feed url whose description asks for one object per feed item with the fields `headline_title`, `source_or_site`, `published_time` and `article_url`:

```
npx -p @brightdata/cli bdata scraper create "https://news.google.com/rss/search?q=artificial+intelligence" "..."
```

2. **Save it to production.** This step matters and is easy to miss. A collector that only exists as a draft, or one whose fix was approved through `bdata scraper approve`, does not necessarily serve the new template on live runs. Open the collector in the Scraper Studio web IDE and use Save to Production before relying on it.

3. **Verify with a real run** before wiring it in, so a bad template is caught here rather than in the app:

```
npx -p @brightdata/cli bdata scraper run <collectorId> "https://news.google.com/rss/search?q=artificial+intelligence" --pretty
```

Confirm the output has one object per story with a non empty title and link. Note there is no format flag on `scraper run` and none is needed: the collector fetches the feed itself and returns structured JSON. The `--format html` flag belongs to `bdata scrape`, the Web Unlocker command, and is only useful for inspecting the raw feed by hand, because its default markdown output strips the XML tags.

4. **Put the id in `.env.local`** as `NEWSPULSE_TOPIC_A_COLLECTOR_ID` and restart the dev server. The next collect populates real headlines, and every panel, the diff, the change feed and Collector Health, works on them with no further changes.

Normalization already unwraps the usual RSS envelope names (`item`, `items`, `entries`, `entry`, `articles`), so the collector can return its stories under any of them.

### Run

```
npm install
npm run dev        # http://localhost:3000
npm run check      # assert based self check of the parsing and diff logic
npm run build      # production build
```

Snapshots and run records are written to `data/*.json`, which is gitignored. Delete that folder to start from a clean history.

**Stop the dev server before running a build.** Both use the same `.next` directory, and building while `next dev` is running corrupts it. If you see `Cannot find module './chunks/vendor-chunks/next.js'`, stop the dev server, delete `.next`, and restart.

### Demo mode

In development the dashboard shows a bordered DEMO MODE strip with three buttons: Healthy, Degrade, Recover. They call `/api/dev/scenario`, which rewrites the selected source stored history into a fixed sequence so the health card walks through healthy, a named missing field, and recovery identically on every take.

Demo mode is off in any production build. To expose it on one deployed instance, for example a judge facing demo, set `NEXT_PUBLIC_PRICEWATCH_DEMO=1`. Both the flag and `NODE_ENV` are inlined at build time, so without the opt in the strip is removed from the client bundle rather than merely hidden, and the route returns 404.

### Deploying

Live collection shells out to the Bright Data CLI, which cannot run in a serverless function. A deployed build detects this and returns a clear message saying live collection runs locally, rather than presenting stored data as a live collect. Snapshots are written to the system temp directory on a serverless host, which is per instance and ephemeral; set `PRICEWATCH_DATA_DIR` to point the store somewhere durable if you mount one.

## Tech stack

- Next.js 15 (App Router) and React 19
- TypeScript in strict mode, no `any` on any public signature
- Tailwind CSS v4 with a token driven dark theme
- shadcn/ui, restyled onto the token system
- recharts for the price history chart
- sonner for toasts
- Bright Data Scraper Studio and the Bright Data CLI for all extraction
- JSON file persistence behind a swappable repository interface, no native dependencies
