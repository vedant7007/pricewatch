# Demo video script, NewsPulse, 2 to 3 minutes, narrated

## Before you hit record

- **Keep credentials off screen.** Close `.env.local` and `.env.local.example`, and any terminal that has run `bdata login`. If a terminal is visible, clear the scrollback first. Collector ids should never appear in a frame.
- **Run from local dev** (`npm run dev`), not the deployed url. Live collection genuinely calls Scraper Studio locally, and that is the shot that matters. The deployed instance serves a recorded snapshot, because a serverless function cannot run the CLI.
- **Collect once before recording** so the homepage carries a full hundred headlines rather than the forty in the committed snapshot.
- Browser at desktop width, only the NewsPulse tab visible. No bookmarks bar, no notifications.
- **Narrate.** A silent screen recording scores worse than a spoken walkthrough. Normal pace. Do not rush the two moments that matter, which are the live collect and the degrade to recover.

---

## Shot list

### 0:00 to 0:15: Open on the failure, not the product

**On screen:** `/dashboard`, already in its DEGRADED state. Click Degrade before you start recording so the very first frame is amber. Hold on the amber state and the `MISSING published` chip.

**Say:**
> "This is what a broken scraper actually looks like. Not a crash. Not an error page. The run succeeded, the JSON is valid, the row count is exactly what it should be, and one field is silently gone. Most tools would show you a green check here. Nobody finds out until the data is already wrong."

*The problem lands harder when the audience sees the failure before they know what the product is.*

---

### 0:15 to 0:32: What NewsPulse is

**On screen:** navigate to `/`. Let the headline lanes run for a beat. Scroll slowly past the change feed and the coverage words.

**Say:**
> "NewsPulse watches a news topic continuously. Current headlines, who is carrying the story, what appeared and what dropped off since the last run. Every headline you see is real, scraped minutes ago. But the thing I actually built this for is underneath: the health of the scraper itself."

---

### 0:32 to 1:05: Real collection through Scraper Studio

**On screen:** click **Collect now**. Let it show its Collecting state. Wait for the real run to finish and the toast to land. The headline count updates.

**Say:**
> "That is a real collection, running right now. It shells out to the Bright Data CLI, which runs a collector I built in **Bright Data Scraper Studio**. A hundred headlines, from about sixty different outlets, in one call."

**On screen:** hover a headline so it is obvious these link out to real published articles.

**Say:**
> "And I want to be precise about this. There is no CSS selector anywhere in this project. Not one."

---

### 1:05 to 1:35: The plain-language collector, and getting it to production

**On screen:** show the collector's field description in Scraper Studio next to the JSON that just came back.

**Say:**
> "The collector is defined by a **plain-language field description**. Roughly: one object per feed item, with the headline title, the source, the publication time and the article url. Scraper Studio derives the extraction from that sentence. That is a far more durable instruction than a selector pinned to one version of one page."

**Say, over the same shot:**
> "It also did not work first time. The feed returns no link field and no source field, both are buried in the description html. I healed the collector to fix that, and here is the part worth knowing. The CLI previewed a correct fix and reported approved, but live runs kept serving the old template. It only actually published after Save to Production in the Scraper Studio web IDE. That went into my submission as platform feedback."

*This beat is honest and it is a strength. It shows real depth of use rather than a happy path demo.*

---

### 1:35 to 2:20: Detection, the moment that matters

**On screen:** back to `/dashboard`. Click **Degrade**. Let the state settle to amber. Hold long enough to read the badge, the 75 percent, and the named field.

**Say:**
> "Now let me break it on purpose. A field stops being extracted. Watch. Coverage drops to 75 percent, the state goes DEGRADED, and it names the exact field that vanished: published. Nothing crashed. The run succeeded. That is the failure mode that normally hides."

**Beat. Then click Recover.**

**Say:**
> "And when the field comes back, it says that too. Coverage returns to 100 percent, the recovered field is named, and the run is recorded next to every previous one."

**On screen:** scroll to show the change feed entry with the old wording struck through beside the new.

**Say:**
> "The reason this works is the benchmark. Coverage is measured against the most fields that collector has **ever** returned, not against a schema I declared up front. So a field that quietly disappears cannot hide. It is arithmetic, not configuration."

*Say detection, not repair. NewsPulse detects and reports. A person fixes the collector. Do not claim otherwise on camera.*

---

### 2:20 to 2:40: Close

**On screen:** back to `/`, lanes still running, pipeline healthy. Hold still and let it breathe.

**Say:**
> "The world keeps moving. NewsPulse keeps watching."

**Beat.**

> "Scrapers do not fail loudly. NewsPulse makes them fail visibly."

**End card, last 3 seconds:** NewsPulse, the live url, the repo url.

---

## Timing

| Segment | Length | Running total |
| --- | --- | --- |
| Open on the failure | 15s | 0:15 |
| What NewsPulse is | 17s | 0:32 |
| Real collection | 33s | 1:05 |
| Plain-language collector and heal to production | 30s | 1:35 |
| Degrade to recover | 45s | 2:20 |
| Close | 20s | 2:40 |

Target 2:40, which leaves headroom under three minutes for natural pacing.

---

## Say these out loud, word for word

- "Bright Data Scraper Studio"
- "plain-language field description"
- "There is no CSS selector anywhere in this project"
- "coverage against the most fields that collector has ever returned"
- "Save to Production in the Scraper Studio web IDE"
- "Scrapers do not fail loudly. NewsPulse makes them fail visibly."

## Do not say

- That the scraper repairs itself unattended. It does not. The heal needed a human step in the web IDE, and that is the better story anyway.
- Any number the product does not measure. There is no latency figure, no uptime percentage, no repair counter. Every value on screen is real, and that is worth more than a fuller looking dashboard.
