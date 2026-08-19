// Compares two snapshots and reports added, removed and changed rows plus missing and recovered fields.

import type { ScrapeRow, Snapshot } from "@/lib/types";

export interface FieldChange {
  field: string;
  /** Raw strings are always preserved, the numeric forms are only used for comparison and charts. */
  from: string;
  to: string;
  fromNumeric: number | null;
  toNumeric: number | null;
}

export interface ChangedRow {
  key: string;
  changes: FieldChange[];
}

export interface DiffResult {
  /** True when there was no previous snapshot, so every row is new and nothing is a change. */
  isBaseline: boolean;
  added: ScrapeRow[];
  removed: ScrapeRow[];
  changed: ChangedRow[];
  /** Fields the previous snapshot had that this one does not, the self-healing warning signal. */
  missingFields: string[];
  /** Fields that were absent last time and are present again now. */
  recoveredFields: string[];
  /** Rows dropped because they had no usable key, surfaced so silent data loss is visible. */
  skippedRowCount: number;
}

/**
 * Pulls a comparable number out of a price-like string such as "$20/mo", "1,299 USD" or "Free".
 * Returns null when there is no number, in which case callers fall back to raw string comparison.
 */
export function parseNumeric(value: string): number | null {
  const match = value.match(/-?\d[\d,]*(?:\.\d+)?/);
  if (!match) return null;
  const parsed = Number(match[0].replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

/** Field names a collector produced, excluding the internal identity field. */
export function collectorFields(rows: ScrapeRow[]): string[] {
  const fields = new Set<string>();
  for (const row of rows) {
    for (const field of Object.keys(row)) {
      if (field !== "key") fields.add(field);
    }
  }
  return [...fields].sort();
}

/**
 * Chosen comparison behaviour for price-like fields:
 *
 * The raw string is never modified, it is what gets stored and displayed. Comparison is
 * numeric whenever both sides yield a number, so "$20/mo" versus "$20 / month" is treated
 * as formatting noise and not reported as a change, while "$20/mo" versus "$25/mo" is a
 * real change. When either side has no number ("Free", "Custom", "Contact us") we fall
 * back to exact string comparison, so wording changes on non numeric plans still surface.
 *
 * The tradeoff is deliberate: a currency change such as "$20/mo" to "20 EUR/mo" would be
 * missed because both parse to 20. Detecting that needs a currency aware parser, which is
 * not worth it until a tracked page actually changes currency.
 */
function valuesEqual(from: string, to: string): boolean {
  if (from === to) return true;
  const fromNumber = parseNumeric(from);
  const toNumber = parseNumeric(to);
  return fromNumber !== null && toNumber !== null && fromNumber === toNumber;
}

/** Indexes rows by key, skipping keyless rows and counting them. */
function indexByKey(rows: ScrapeRow[]): { index: Map<string, ScrapeRow>; skipped: number } {
  const index = new Map<string, ScrapeRow>();
  let skipped = 0;
  for (const row of rows) {
    if (typeof row.key !== "string" || row.key.trim() === "") {
      skipped += 1;
      continue;
    }
    index.set(row.key, row);
  }
  return { index, skipped };
}

export function diffSnapshots(previous: Snapshot | null, current: Snapshot): DiffResult {
  const currentIndex = indexByKey(current.rows);

  if (previous === null) {
    return {
      isBaseline: true,
      added: [...currentIndex.index.values()],
      removed: [],
      changed: [],
      missingFields: [],
      recoveredFields: [],
      skippedRowCount: currentIndex.skipped,
    };
  }

  const previousIndex = indexByKey(previous.rows);

  const added: ScrapeRow[] = [];
  const changed: ChangedRow[] = [];

  for (const [key, currentRow] of currentIndex.index) {
    const previousRow = previousIndex.index.get(key);
    if (!previousRow) {
      added.push(currentRow);
      continue;
    }

    const changes: FieldChange[] = [];
    // Only fields present on both sides count as changes, field loss is reported as missingFields.
    for (const field of Object.keys(currentRow)) {
      if (field === "key") continue;
      const to = currentRow[field];
      const from = previousRow[field];
      if (from === undefined || valuesEqual(from, to)) continue;
      changes.push({ field, from, to, fromNumeric: parseNumeric(from), toNumeric: parseNumeric(to) });
    }

    if (changes.length > 0) changed.push({ key, changes });
  }

  const removed = [...previousIndex.index.entries()]
    .filter(([key]) => !currentIndex.index.has(key))
    .map(([, row]) => row);

  const previousFields = new Set(collectorFields(previous.rows));
  const currentFields = new Set(collectorFields(current.rows));

  return {
    isBaseline: false,
    added,
    removed,
    changed,
    missingFields: [...previousFields].filter((field) => !currentFields.has(field)).sort(),
    recoveredFields: [...currentFields].filter((field) => !previousFields.has(field)).sort(),
    skippedRowCount: currentIndex.skipped,
  };
}
