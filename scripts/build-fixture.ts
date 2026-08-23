// Regenerates the committed demo fixture from the shared demo plan data, run with "npm run fixture".

import { promises as fs } from "node:fs";
import path from "node:path";
import { sources } from "@/config/sources";
import { buildScenarioSteps, plansFor } from "@/lib/demo-data";
import { collectorFields } from "@/lib/diff";
import type { RunRecord, Snapshot } from "@/lib/types";

/**
 * Fixed base instant and spacing. The read path rebases these onto the current clock, so the
 * committed file stays byte stable while the dashboard still shows a recent "last run".
 */
const BASE_INSTANT = Date.parse("2026-01-01T00:00:00.000Z");
const SPACING_MS = 2 * 60 * 1000;

async function main() {
  const snapshots: Snapshot[] = [];
  const runs: RunRecord[] = [];

  sources.forEach((source, sourceIndex) => {
    // The fixture is exactly the "healthy" step, so a cold instance matches the Healthy button.
    const steps = buildScenarioSteps("healthy", plansFor(source.id));

    steps.forEach((step, stepIndex) => {
      // Sources are offset by a few seconds so the ordering is stable and obviously distinct.
      const capturedAt = new Date(
        BASE_INSTANT - (steps.length - 1 - stepIndex) * SPACING_MS + sourceIndex * 1000,
      ).toISOString();

      snapshots.push({
        id: `demo-fixture-${source.id}-${stepIndex}`,
        sourceId: source.id,
        capturedAt,
        rows: step.rows,
      });

      runs.push({
        id: `demo-fixture-run-${source.id}-${stepIndex}`,
        sourceId: source.id,
        status: step.status,
        fieldCount: collectorFields(step.rows).length,
        rowCount: step.rows.length,
        capturedAt,
        ...(step.error ? { error: step.error } : {}),
      });
    });
  });

  const target = path.join(process.cwd(), "fixtures", "demo-snapshots.json");
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, `${JSON.stringify({ snapshots, runs }, null, 2)}\n`, "utf8");

  console.log(`wrote ${target}`);
  console.log(`  ${snapshots.length} snapshots, ${runs.length} runs across ${sources.length} sources`);
}

void main();
