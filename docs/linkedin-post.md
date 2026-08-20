# LinkedIn post drafts (Daily Bugle track)

Attach a clip or a two frame screenshot of the degrade to recover moment: the amber DEGRADED card with the named missing field, then the green RECOVERED chip at 100 percent.

---

## Draft A (recommended, leads with the insight)

Most broken scrapers do not crash.

That is the part people miss. A pricing page gets redesigned, your scraper still returns HTTP 200, still returns valid JSON, row counts still look normal. One field is just empty on every row now. Nothing throws, no alert fires, and your pricing team keeps making decisions on a column that stopped being extracted three weeks ago.

I spent this weekend building PriceWatch for the Into the Scrape-Verse hackathon, and I made that failure mode the actual product.

It tracks competitor pricing across providers over time, but the biggest panel on the dashboard is not the price table. It is the Collector Health card: field coverage against the historical maximum, which fields went missing, which came back, and how many runs failed in a row.

The part I keep showing people is fifteen seconds long. A field drops out, the card goes amber, DEGRADED, coverage falls to 75 percent, and a chip names the exact field that vanished. Next run, it heals. RECOVERED chip, back to 100 percent, and the price change that came with it flows into the chart.

The reason it can heal is Bright Data Scraper Studio. I did not write a single CSS selector. Every field is defined by a plain-language description of what it means, not where it sits in the DOM. When the page structure changes, extraction gets re-derived from that description instead of silently matching nothing.

Brittle selectors break. Intent heals.

Built with Next.js, TypeScript and Bright Data Scraper Studio.

@WeMakeDevs @Bright Data

#BuildInPublic #WebScraping #BrightData #WeMakeDevs #NextJS #TypeScript

---

## Draft B (shorter, punchier)

Your scraper is probably not broken. It is worse than that: it is half working and not telling you.

Page gets redesigned, scraper returns 200, JSON is valid, row count is fine, and one column is silently empty forever.

So for the Into the Scrape-Verse hackathon I built PriceWatch, a competitor pricing tracker where scraper reliability is the headline feature, not a footnote.

Watch the fifteen seconds in the clip: field disappears, health card goes amber and names it, next run it recovers to 100 percent.

It can heal because I wrote zero CSS selectors. Bright Data Scraper Studio extracts from a plain-language description of what each field means, so a redesign re-derives extraction instead of quietly matching nothing.

Selectors break. Intent heals.

@WeMakeDevs @Bright Data

#BuildInPublic #BrightData #WeMakeDevs #WebScraping

---

## Notes

- Check the exact tag handles for WeMakeDevs and Bright Data on LinkedIn before posting, the plain text above will not create a real mention.
- If you post the repo link, confirm no collector ids are committed first. They live in `.env.local`, which is gitignored, but check `.env.local.example` before making the repo public, it currently carries real ids.
