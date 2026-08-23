// Reads a scraped row as a news headline, the domain shape NewsPulse tracks.

/**
 * Source: Google News RSS, https://news.google.com/rss/search?q=<topic>
 * Feed shape: one item element per story carrying title, source, pubDate and link.
 *
 * The feed is pre structured XML, so it needs no rendering and no anti bot handling, which
 * is why it was chosen over rendered listing pages. Fetched as raw XML it returns 100 item
 * elements with 100 each of pubDate, source and link, and no blocking.
 *
 * One inspection note: `bdata scrape` defaults to markdown and strips the XML tags, so use
 * `--format html` when eyeballing the feed by hand. That flag is only for `bdata scrape`.
 * A Scraper Studio collector fetches the feed itself and returns structured JSON, so
 * `bdata scraper run` neither has nor needs a format flag.
 */

import { fieldOf } from "@/lib/format";
import type { ScrapeRow } from "@/lib/types";

export const TITLE_FIELDS = ["headline_title", "title", "headline", "name"];
export const SOURCE_FIELDS = ["source_or_site", "source", "site", "publisher", "outlet"];
export const PUBLISHED_FIELDS = ["published_time", "pubdate", "publish_date", "published", "posted", "age", "date"];
export const URL_FIELDS = ["article_url", "url", "link", "href"];

export interface Headline {
  /** Stable identity, the article url, which is the only value guaranteed unique per story. */
  key: string;
  title: string;
  source: string;
  /** Raw publication date or relative age exactly as the feed returned it. */
  published: string;
  articleUrl: string;
}

/**
 * A headline has no natural id, and titles repeat across outlets and get lightly reworded,
 * so identity comes from the article url. Google News item links are stable per story, which
 * makes them the right key for tracking the same story across runs.
 */
export function headlineKey(fields: Record<string, string>): string {
  return (fieldOf(fields, URL_FIELDS) ?? "").trim();
}

/**
 * Projects a stored row onto the headline shape. Storage stays a flat map of raw strings so
 * the diff, the JSON store and the collector output keep one contract, exactly as the pricing
 * rows do today.
 */
export function toHeadline(row: ScrapeRow): Headline {
  const articleUrl = fieldOf(row, URL_FIELDS) ?? "";
  return {
    key: row.key !== "" ? row.key : articleUrl,
    title: fieldOf(row, TITLE_FIELDS) ?? "",
    source: fieldOf(row, SOURCE_FIELDS) ?? "",
    published: fieldOf(row, PUBLISHED_FIELDS) ?? "",
    articleUrl,
  };
}

/** Google News item links all sit under this prefix, and the guid is the article id. */
const GOOGLE_NEWS_ARTICLE = "https://news.google.com/rss/articles/";

/** The RSS description is a fragment of html, the first href in it is the article link. */
function hrefFrom(html: string): string {
  const match = html.match(/href="([^"]+)"/i);
  return match ? match[1] : "";
}

/** Google puts the outlet name in a font tag at the end of the description fragment. */
function outletFrom(html: string): string {
  const match = html.match(/<font[^>]*>([^<]+)<\/font>/i);
  return match ? match[1].trim() : "";
}

/** Google News suffixes every title with " - Outlet", so the outlet is recoverable from it. */
function splitTitle(raw: string): { title: string; source: string } {
  const at = raw.lastIndexOf(" - ");
  if (at <= 0) return { title: raw.trim(), source: "" };
  return { title: raw.slice(0, at).trim(), source: raw.slice(at + 3).trim() };
}

/**
 * Rewrites a raw Google News RSS item onto the four canonical headline fields.
 *
 * The live feed collector returns title, publish_date, description and guid. It has no link
 * field and no source field: the article url and the outlet are both buried in the html of
 * the description, and the outlet is also suffixed onto the title. Canonicalizing here means
 * the store, the diff and the health model see the same four field names whether a row came
 * from the live feed or from the committed fixture.
 *
 * Returns null when the row is not a news item, so other collector shapes pass through
 * untouched.
 */
export function canonicalizeHeadlineFields(fields: Record<string, string>): Record<string, string> | null {
  const rawTitle = fieldOf(fields, TITLE_FIELDS) ?? "";
  if (rawTitle === "") return null;

  const description = fields.description ?? "";
  const guid = fields.guid ?? "";
  const articleUrl =
    (fieldOf(fields, URL_FIELDS) ?? "") ||
    hrefFrom(description) ||
    (guid !== "" ? `${GOOGLE_NEWS_ARTICLE}${guid}?oc=5` : "");

  // Without a url there is nothing stable to track a story by, so this is not a news row.
  if (articleUrl === "") return null;

  const split = splitTitle(rawTitle);
  const source = (fieldOf(fields, SOURCE_FIELDS) ?? "") || outletFrom(description) || split.source;

  return {
    headline_title: split.title,
    source_or_site: source,
    published: fieldOf(fields, PUBLISHED_FIELDS) ?? "",
    article_url: articleUrl,
  };
}
