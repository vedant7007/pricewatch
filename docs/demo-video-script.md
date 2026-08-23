# Demo video script, 2 to 3 minutes, narrated

## Before you hit record

- **Keep credentials off screen.** Close `.env.local`, `.env.local.example`, and any terminal that has run `bdata login`. If you show a terminal, clear scrollback first. Collector ids should never be visible in a frame.
- Run from **local dev** (`npm run dev`), not the deployed URL. Live collection genuinely calls Scraper Studio locally and that is the shot that matters.
- Have the browser at desktop width, dark theme, and only the PriceWatch tab visible. No bookmarks bar, no notifications.
- Narrate. A silent screen recording scores worse than a spoken walkthrough. Speak at a normal pace, do not rush the two money shots.

---

## Shot list

### 0:00 to 0:15: Open on the broken state, not the product

**On screen:** the Collector Health card already in its DEGRADED state (click Degrade before you start recording so the very first frame is amber). Hold on the amber card and the `MISSING billing_period` chip.

**Say:**
> "This is what a broken scraper actually looks like. Not a crash. Not an error page. A successful run, valid JSON, the right number of rows, and one field silently gone. Most scraping tools would show you a green checkmark here. Nobody finds out until the data is already wrong."

*Why this order: the problem lands harder when the audience sees the failure before they know what the product is.*

---

### 0:15 to 0:30: What PriceWatch is

**On screen:** click Healthy, let the card settle to 100 percent, then scroll so the pricing table and history chart are visible.

**Say:**
> "PriceWatch tracks competitor pricing across providers over time. It does the normal things: current plans, price history, what changed since the last run. But the biggest panel on the page is the health of the scraper itself, and that is the whole point of the project."

---

### 0:30 to 1:00: Live collection through Scraper Studio

**On screen:** click Refresh on the Vercel source. Let the button show its Collecting state. Wait for the real run to finish and the toast to appear.

**Say:**
> "This is a real collection running right now. It shells out to the Bright Data CLI, which runs a collector I built in **Bright Data Scraper Studio**. I want to be precise about this: I did not write a single CSS selector in this project. Every field is defined by a **plain-language field description**, something like 'the plan name, the monthly price, the billing period, and the included features'. Scraper Studio derives the extraction from that description."

**On screen:** as the toast lands and rows update, hover the source page link so it is obvious these are real public pricing pages.

**Say:**
> "Two collectors, one on Vercel's pricing page, one on Netlify's."

---

### 1:00 to 1:25: Why the collector is specified by intent

**On screen:** show the Scraper Studio collector's plain-language field description next to the structured JSON that came back from the run you just did.

**Say:**
> "There is no CSS selector anywhere in this project. The collector is specified by what each field means, not by where it sits in the DOM, and that is a more durable instruction than a selector pinned to one version of one page. But I am not going to claim it can never break. Nothing can promise that. What I can do is prove that when extraction does break, you find out immediately."

*Do not claim the collector self-repaired. It was not demonstrated, so it does not go in the video.*

---

### 1:25 to 2:05: Detection and recovery, the money shot

**On screen:** click **Degrade**. Let the card animate to amber. Hold long enough for the viewer to read the badge, the 75 percent, and the named field.

**Say:**
> "Now let me break it on purpose. A field stops being extracted. Watch the card. Coverage drops to 75 percent, the status goes DEGRADED, and it names the exact field that disappeared: billing period. Nothing crashed here. The run succeeded. That is the failure mode that normally hides."

**Beat. Then click Recover.**

**Say:**
> "And the next run heals it. Coverage back to 100 percent, a RECOVERED chip naming the field that came back, and the price change that arrived with it flows straight into the history chart and the change feed."

**On screen:** scroll briefly to show the changes feed entry with the struck-through old price and the highlighted new one.

**Say:**
> "The way this works is that coverage is measured against the most fields that collector has ever returned, not against a schema I declared up front. So a field that quietly vanishes cannot hide. It is arithmetic, not configuration."

---

### 2:05 to 2:25: Compare view

**On screen:** click Compare. Show the tier aligned table with the cheaper marker and the unpaired tier.

**Say:**
> "And because both collectors return clean structured data, the two providers align tier by tier, cheapest against cheapest, with the cheaper side marked and tiers that only one provider offers called out as unpaired."

---

### 2:25 to 2:40: Close on the thesis

**On screen:** back to the Collector Health card at 100 percent, healthy and green. Hold still.

**Say:**
> "Scrapers do not fail loudly. PriceWatch makes them fail visibly."

**End card, on screen for the last 3 seconds:** project name, live URL, repo URL.

---

## Timing summary

| Segment | Length | Running total |
| --- | --- | --- |
| Broken state open | 15s | 0:15 |
| What it is | 15s | 0:30 |
| Live Scraper Studio collection | 30s | 1:00 |
| Why intent beats selectors | 25s | 1:25 |
| Degrade to recover | 40s | 2:05 |
| Compare view | 20s | 2:25 |
| Close | 15s | 2:40 |

Target 2:40, which leaves headroom under 3 minutes for natural pacing.

---

## Phrases to make sure you actually say out loud

- "Bright Data Scraper Studio"
- "plain-language field description"
- "I did not write a single CSS selector"
- "coverage against the most fields it has ever returned"
- "when extraction breaks, you find out immediately and by name"
- "Scrapers do not fail loudly. PriceWatch makes them fail visibly."
