// Captures the current real snapshots into the committed fixture, run with "npm run fixture:capture".

import { promises as fs } from "node:fs";
import path from "node:path";
import { sources } from "@/config/sources";
import { collectorFields } from "@/lib/diff";
import type { RunRecord, Snapshot } from "@/lib/types";

/**
 * The committed fixture is what a deployed instance serves, because a serverless function
 * cannot run the Bright Data CLI. Capturing a real collect rather than generating synthetic
 * rows means the deployed page shows genuine outlets and genuine headlines.
 *
 * The file stays deterministic: fixed ids, a fixed base instant, and a fixed row cap. The
 * read path in lib/demo-fixture.ts rebases the timestamps onto the current clock, so the
 * committed bytes never change while the page still reads as recent.
 */
const BASE_INSTANT = Date.parse("2026-01-01T00:00:00.000Z");
const SPACING_MS = 2 * 60 * 1000;

/** Enough rows for full lanes, real outlet spread and a meaningful coverage ranking. */
const MAX_ROWS = 40;

/** Keep the two most recent snapshots per source, so the diff and health have a previous run. */
const SNAPSHOTS_PER_SOURCE = 2;

async function main() {
  const dataDir = process.env.PRICEWATCH_DATA_DIR ?? path.join(process.cwd(), "data");
  const stored: Snapshot[] = JSON.parse(await fs.readFile(path.join(dataDir, "snapshots.json"), "utf8"));

  const snapshots: Snapshot[] = [];
  const runs: RunRecord[] = [];

  sources.forEach((source, sourceIndex) => {
    const own = stored
      .filter((snapshot) => snapshot.sourceId === source.id)
      .sort((a, b) => a.capturedAt.localeCompare(b.capturedAt))
      .slice(-SNAPSHOTS_PER_SOURCE);

    if (own.length === 0) {
      console.warn(`  no stored snapshots for ${source.id}, skipping`);
      return;
    }

    own.forEach((snapshot, index) => {
      const rows = snapshot.rows.slice(0, MAX_ROWS);
      const capturedAt = new Date(
        BASE_INSTANT - (own.length - 1 - index) * SPACING_MS + sourceIndex * 1000,
      ).toISOString();

      snapshots.push({ id: `demo-fixture-${source.id}-${index}`, sourceId: source.id, capturedAt, rows });
      runs.push({
        id: `demo-fixture-run-${source.id}-${index}`,
        sourceId: source.id,
        status: "ok",
        fieldCount: collectorFields(rows).length,
        rowCount: rows.length,
        capturedAt,
      });
    });
  });

  const target = path.join(process.cwd(), "fixtures", "demo-snapshots.json");
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, `${JSON.stringify({ snapshots, runs }, null, 2)}\n`, "utf8");

  const bytes = (await fs.stat(target)).size;
  console.log(`wrote ${target}`);
  console.log(`  ${snapshots.length} snapshots, ${runs.length} runs, ${Math.round(bytes / 1024)} KB`);
  for (const snapshot of snapshots) {
    const outlets = new Set(snapshot.rows.map((row) => row.source_or_site));
    console.log(`  ${snapshot.id}: ${snapshot.rows.length} rows, ${outlets.size} outlets`);
  }
}

void main();
