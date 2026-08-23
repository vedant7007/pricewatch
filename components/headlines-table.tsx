// Latest tracked headlines for one topic, newest field values as the collector returned them.

"use client";

import { ArrowUpRightIcon, NewspaperIcon } from "lucide-react";
import { Panel, PanelEmpty } from "@/components/panel";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toHeadline } from "@/lib/headline";
import type { ScrapeRow } from "@/lib/types";

// At phone width the table scrolls horizontally inside its own container, which the shadcn
// Table provides. The panel must therefore never set overflow-hidden, that would clip the
// wider columns without letting the user reach them.

function Missing() {
  return <span className="text-body text-ink-3">not captured</span>;
}

export function HeadlinesTable({
  rows,
  sourceName,
  delayMs = 0,
}: {
  rows: ScrapeRow[];
  sourceName: string;
  delayMs?: number;
}) {
  const headlines = rows.map(toHeadline);

  return (
    <Panel
      eyebrow="Latest snapshot"
      title={`${sourceName} headlines`}
      description={headlines.length > 0 ? `${headlines.length} headlines tracked` : undefined}
      delayMs={delayMs}
    >
      {headlines.length === 0 ? (
        <PanelEmpty
          icon={<NewspaperIcon aria-hidden="true" className="size-6" />}
          title="No snapshot yet"
          hint="Run a collect to capture the current headlines for this topic."
        />
      ) : (
        <div className="-mx-4 sm:-mx-5">
          <Table className="w-full">
            <TableHeader>
              <TableRow className="border-line hover:bg-transparent">
                <TableHead scope="col" className="pl-4 text-label uppercase text-ink-3 sm:pl-5">Headline</TableHead>
                <TableHead scope="col" className="text-label uppercase text-ink-3">Source</TableHead>
                <TableHead scope="col" className="text-label uppercase text-ink-3">Age</TableHead>
                <TableHead scope="col" className="pr-4 text-label uppercase text-ink-3 sm:pr-5">Link</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {headlines.map((headline, index) => (
                <TableRow key={`${headline.key}-${index}`} className="border-line align-top hover:bg-surface-hover/50">
                  <TableCell className="max-w-md pl-4 sm:pl-5">
                    {headline.title === "" ? <Missing /> : <span className="font-medium text-ink">{headline.title}</span>}
                  </TableCell>
                  <TableCell className="text-body text-ink-2">
                    {headline.source === "" ? <Missing /> : headline.source}
                  </TableCell>
                  <TableCell className="tnum font-mono text-data text-ink-3">
                    {headline.published === "" ? <Missing /> : headline.published}
                  </TableCell>
                  <TableCell className="pr-4 sm:pr-5">
                    {headline.articleUrl === "" ? (
                      <Missing />
                    ) : (
                      <a
                        href={headline.articleUrl}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Open article: ${headline.title || "untitled"}`}
                        className="inline-flex items-center gap-1 text-body text-ink-3 hover:text-accent-solid"
                      >
                        open
                        <ArrowUpRightIcon aria-hidden="true" className="size-3.5" />
                      </a>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Panel>
  );
}
