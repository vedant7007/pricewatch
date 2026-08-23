# LinkedIn post, Daily Bugle track

## Before you post, do these four things

1. **Type the mentions, do not paste them.** Type `@WeMakeDevs` and `@Bright Data` and pick each one from the LinkedIn dropdown so they become real linked mentions. Typed as plain text they do nothing.
2. **Attach the visual.** Either the degrade to recover clip (roughly 15 seconds: the amber DEGRADED state with the named missing field, then RECOVERED back at 100 percent) or a two frame before and after screenshot of the same moment. The post is much weaker without it.
3. **Fill the two placeholders** below with the live link and the repo link.
4. **After posting, drop the post link into the WeMakeDevs X thread** that is actively collecting Scrape-Verse entries. That is what gets it counted for the track.

---

## Post text, ready to publish

Most broken scrapers do not crash.

That is the part people miss. The page gets redesigned, your scraper still returns a 200, the JSON is still valid, the row count still looks normal. One column is just silently empty now. Nothing throws. No alert fires. And your team keeps reading a feed that stopped carrying that field three weeks ago.

So for the Into the Scrape-Verse hackathon I built NewsPulse, and I made that exact failure mode the product.

It watches a news topic through Google News and reports what appeared, what dropped off and what got reworded. But the loudest thing on the page is not the headline feed. It is the Collector Health card: field coverage measured against the most fields that collector has *ever* returned, which fields went missing, which came back, and how many runs failed in a row.

That one design choice is the thing I am proudest of. Because the benchmark is the collector's own history rather than a schema I declared up front, a field that quietly disappears cannot hide. Coverage drops, the card goes amber, and a chip names the exact field that vanished.

The demo is 15 seconds. A field drops out, the card goes DEGRADED at 75 percent with the missing field named. When it comes back, the card says so: RECOVERED chip, coverage returns to 100 percent, and the story that changed wording alongside it shows up in the change feed with both versions.

Building on Bright Data Scraper Studio is what made this tractable. I wrote zero CSS selectors. Every field is defined by a plain-language description of what it means, not where it sits in the DOM, which is a far more durable instruction than one pinned to a single version of a page.

But I am not going to tell you extraction never breaks. Nothing can promise that. What I can promise is that when it breaks you know within one run, and you know exactly which field.

Scrapers do not fail loudly. NewsPulse makes them fail visibly.

Live: [PASTE LIVE LINK]
Code: [PASTE REPO LINK]

Built with Bright Data Scraper Studio during the @WeMakeDevs Scrape-Verse hackathon.

#BuildInPublic #WebScraping #BrightData #WeMakeDevs #NextJS #TypeScript

---

## If you want a shorter variant

Most broken scrapers do not crash. They return a 200 with a silently missing column, and nobody notices until the data is already wrong.

So I built NewsPulse for the Into the Scrape-Verse hackathon: a live news tracker where scraper reliability is the headline feature, not a footnote.

Watch the clip. A field disappears, the health card goes amber and names it, and coverage drops. When the field returns, the card says that too.

The trick is the benchmark. Coverage is measured against the most fields that collector has ever returned, not against a schema I declared up front, so a field that quietly vanishes cannot hide.

I wrote zero CSS selectors for it. Bright Data Scraper Studio extracts from a plain-language description of what each field means, which is a more durable instruction than one tied to a single page layout. It is still not a guarantee, and that is exactly why the monitoring layer exists.

Scrapers do not fail loudly. NewsPulse makes them fail visibly.

Live: [PASTE LIVE LINK]
Code: [PASTE REPO LINK]

Built with Bright Data Scraper Studio during the @WeMakeDevs Scrape-Verse hackathon.

#BuildInPublic #BrightData #WeMakeDevs #WebScraping
