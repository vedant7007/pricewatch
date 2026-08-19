// Shared domain types for PriceWatch: sources, scraped rows, snapshots, run records, and the Result union.

/** A tracked pricing page, backed by one Bright Data Scraper Studio collector. */
export interface Source {
  id: string;
  name: string;
  collectorId: string;
  url: string;
}

/**
 * One scraped record. `key` is the stable identity of the row (a plan name, a SKU, etc.)
 * and is used to match rows across snapshots. Every other field is an arbitrary string
 * so collector output shape changes do not break the type layer.
 */
export interface ScrapeRow {
  key: string;
  [field: string]: string;
}

/** All rows captured from one source at one point in time. */
export interface Snapshot {
  id: string;
  sourceId: string;
  capturedAt: string;
  rows: ScrapeRow[];
}

export type RunStatus = "ok" | "failed" | "partial";

/** The outcome of one collector invocation, kept even when it failed. */
export interface RunRecord {
  id: string;
  sourceId: string;
  status: RunStatus;
  fieldCount: number;
  rowCount: number;
  capturedAt: string;
  error?: string;
}

/** Discriminated union used instead of throwing across module boundaries. */
export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const err = <T = never>(error: string): Result<T> => ({ ok: false, error });
