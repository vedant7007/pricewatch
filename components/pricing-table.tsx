// Latest pricing snapshot for one source, rendered as a table with expandable feature lists.

"use client";

import { useState } from "react";
import { ChevronDownIcon, FlagIcon, TableIcon } from "lucide-react";
import { Panel, PanelEmpty } from "@/components/panel";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  FEATURE_FIELDS,
  PERIOD_FIELDS,
  PLAN_FIELDS,
  PRICE_FIELDS,
  fieldOf,
  parseFeatures,
} from "@/lib/format";
import type { ScrapeRow } from "@/lib/types";
import { cn } from "@/lib/utils";

const VISIBLE_FEATURES = 3;

// At phone width the table scrolls horizontally inside its own container, which the shadcn
// Table provides. The panel must therefore never set overflow-hidden, that would clip the
// wider columns without letting the user reach them.

function FeatureList({ features, rowLabel }: { features: string[]; rowLabel: string }) {
  const [expanded, setExpanded] = useState(false);

  if (features.length === 0) {
    return <span className="text-body text-ink-3">not captured</span>;
  }

  const shown = expanded ? features : features.slice(0, VISIBLE_FEATURES);
  const hidden = features.length - shown.length;

  return (
    <div className="space-y-1.5">
      <ul className="space-y-1">
        {shown.map((feature) => (
          <li key={feature} className="flex gap-2 text-body text-ink-2">
            <span aria-hidden="true" className="mt-[0.45rem] size-1 shrink-0 rounded-full bg-ink-3" />
            <span className="min-w-0">{feature}</span>
          </li>
        ))}
      </ul>
      {hidden > 0 || expanded ? (
        <button
          type="button"
          onClick={() => setExpanded((open) => !open)}
          aria-expanded={expanded}
          aria-label={expanded ? `Collapse features for ${rowLabel}` : `Show all features for ${rowLabel}`}
          className="inline-flex items-center gap-1 rounded-md text-label font-semibold uppercase text-accent-solid hover:text-accent-strong"
        >
          <ChevronDownIcon
            aria-hidden="true"
            className={cn("size-3.5 transition-transform duration-200", expanded && "rotate-180")}
          />
          {expanded ? "Show less" : `${hidden} more`}
        </button>
      ) : null}
    </div>
  );
}

export function PricingTable({
  rows,
  sourceName,
  delayMs = 0,
  compact = false,
}: {
  rows: ScrapeRow[];
  sourceName: string;
  delayMs?: number;
  compact?: boolean;
}) {
  return (
    <Panel
      eyebrow="Latest snapshot"
      title={compact ? sourceName : `${sourceName} pricing`}
      description={rows.length > 0 ? `${rows.length} plans tracked` : undefined}
      delayMs={delayMs}
    >
      {rows.length === 0 ? (
        <PanelEmpty
          icon={<TableIcon aria-hidden="true" className="size-6" />}
          title="No snapshot yet"
          hint="Run a collect to capture the current pricing table for this source."
        />
      ) : (
        <div className="-mx-4 sm:-mx-5">
          <Table className="w-full">
            <TableHeader>
              <TableRow className="border-line hover:bg-transparent">
                <TableHead className="pl-4 text-label uppercase text-ink-3 sm:pl-5">Plan</TableHead>
                <TableHead className="text-label uppercase text-ink-3">Price</TableHead>
                <TableHead className="text-label uppercase text-ink-3">Billing</TableHead>
                {compact ? null : (
                  <TableHead className="pr-4 text-label uppercase text-ink-3 sm:pr-5">Features</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, index) => {
                const plan = fieldOf(row, PLAN_FIELDS) ?? row.key ?? "unnamed";
                const price = fieldOf(row, PRICE_FIELDS);
                const period = fieldOf(row, PERIOD_FIELDS);
                const features = parseFeatures(fieldOf(row, FEATURE_FIELDS));
                const flagged = row.key.trim() === "";

                return (
                  <TableRow key={`${plan}-${index}`} className="border-line align-top hover:bg-surface-hover/50">
                    <TableCell className="pl-4 sm:pl-5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-ink">{plan}</span>
                        {flagged ? (
                          <span
                            title="This row had no stable key, so it cannot be tracked across runs"
                            className="inline-flex items-center gap-1 rounded-full border border-warning/35 bg-warning-soft px-1.5 py-0.5 text-label font-semibold uppercase text-warning"
                          >
                            <FlagIcon aria-hidden="true" className="size-3" />
                            flagged
                          </span>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="tnum font-mono text-data font-medium text-ink">
                      {price ?? <span className="text-ink-3">not captured</span>}
                    </TableCell>
                    <TableCell className="tnum font-mono text-data text-ink-3">{period ?? "-"}</TableCell>
                    {compact ? null : (
                      <TableCell className="max-w-md pr-4 sm:pr-5">
                        <FeatureList features={features} rowLabel={plan} />
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </Panel>
  );
}
