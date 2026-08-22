// Side by side plan comparison for two providers, aligned into tiers by price rank.

"use client";

import { ArrowLeftRightIcon, ScaleIcon } from "lucide-react";
import { Panel, PanelEmpty } from "@/components/panel";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { comparePlans, type ComparedPlan } from "@/lib/compare";
import type { SourceSummary } from "@/app/api/sources/route";
import { cn } from "@/lib/utils";

function PlanCell({ plan, isCheaper }: { plan: ComparedPlan | null; isCheaper: boolean }) {
  if (plan === null) {
    return (
      <TableCell className="align-top">
        <span className="text-body text-ink-3">no plan at this tier</span>
      </TableCell>
    );
  }

  return (
    <TableCell className="align-top">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className={cn("font-medium", isCheaper ? "text-success" : "text-ink")}>{plan.name}</span>
        <span
          className={cn("tnum font-mono text-data", isCheaper ? "font-semibold text-success" : "text-ink-2")}
        >
          {plan.price === "" ? "not captured" : plan.price}
        </span>
        {isCheaper ? (
          <span className="rounded-full border border-success/35 bg-success-soft px-1.5 py-0.5 text-label font-semibold uppercase text-success">
            cheaper
          </span>
        ) : null}
      </div>
    </TableCell>
  );
}

export function ComparisonTable({
  a,
  b,
  delayMs = 0,
}: {
  a: SourceSummary;
  b: SourceSummary;
  delayMs?: number;
}) {
  const bothCollected = a.latestRows.length > 0 && b.latestRows.length > 0;
  const tiers = bothCollected ? comparePlans(a.latestRows, b.latestRows) : [];

  const missingName = a.latestRows.length === 0 ? a.name : b.name;

  return (
    <Panel
      eyebrow="Head to head"
      title={`${a.name} versus ${b.name}`}
      description={bothCollected ? "Plans aligned by price rank, cheapest tier first" : undefined}
      delayMs={delayMs}
    >
      {!bothCollected ? (
        <PanelEmpty
          icon={<ScaleIcon aria-hidden="true" className="size-6" />}
          title="Nothing to compare yet"
          hint={`${missingName} has no snapshot yet. Collect both sources, then this table lines their plans up tier by tier.`}
        />
      ) : (
        <div className="space-y-3">
          <div className="-mx-4 sm:-mx-5">
            <Table className="w-full">
              <TableHeader>
                <TableRow className="border-line hover:bg-transparent">
                  <TableHead scope="col" className="w-24 pl-4 text-label uppercase text-ink-3 sm:pl-5">
                    Tier
                  </TableHead>
                  <TableHead scope="col" className="text-label uppercase text-ink-3">
                    {a.name}
                  </TableHead>
                  <TableHead scope="col" className="pr-4 text-label uppercase text-ink-3 sm:pr-5">
                    {b.name}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tiers.map((tier) => {
                  const unpaired = tier.a === null || tier.b === null;
                  return (
                    <TableRow
                      key={tier.rank}
                      className={cn("border-line hover:bg-surface-hover/50", unpaired && "bg-warning-soft/30")}
                    >
                      <TableCell className="pl-4 align-top sm:pl-5">
                        <div className="flex flex-col gap-1">
                          <span className="tnum font-mono text-data text-ink-2">{tier.label}</span>
                          {unpaired ? (
                            <span className="w-fit rounded-full border border-warning/35 bg-warning-soft px-1.5 py-0.5 text-label font-semibold uppercase text-warning">
                              unpaired
                            </span>
                          ) : tier.cheaper === "equal" ? (
                            <span className="inline-flex w-fit items-center gap-1 text-label font-semibold uppercase text-ink-3">
                              <ArrowLeftRightIcon aria-hidden="true" className="size-3" />
                              same price
                            </span>
                          ) : null}
                        </div>
                      </TableCell>
                      <PlanCell plan={tier.a} isCheaper={tier.cheaper === "a"} />
                      <PlanCell plan={tier.b} isCheaper={tier.cheaper === "b"} />
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          <p className="border-t border-line pt-3 text-body text-ink-3">
            Tiers are matched by price rank, cheapest against cheapest. It is a readable first pass, not a
            feature level mapping, so providers that package features differently can line up unevenly.
          </p>
        </div>
      )}
    </Panel>
  );
}
