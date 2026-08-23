// The machine layer opens here: an engineering schematic with selectable stages.

"use client";

import { useState } from "react";
import { Marker } from "@/components/site/primitives";
import { cn } from "@/lib/utils";

interface Node {
  id: string;
  label: string;
  detail: string;
}

/** Each node is a real stage in this codebase, named so a reader can go and find it. */
const NODES: Node[] = [
  {
    id: "source",
    label: "Source",
    detail:
      "One Google News RSS feed per tracked topic, read straight from the url in config/sources.ts. The feed is pre structured XML, so there is no rendering and no anti bot handling to do.",
  },
  {
    id: "collector",
    label: "Collector",
    detail:
      "A Bright Data Scraper Studio collector, defined by a plain language description of the wanted fields rather than by selectors. One collector serves every topic, because it is defined by what the fields mean, not by which query produced the feed.",
  },
  {
    id: "spawn",
    label: "Spawn",
    detail:
      "lib/brightdata.ts runs the Bright Data CLI. On Windows it launches npx-cli.js under the current Node binary, because since the CVE-2024-27980 fix Node refuses to spawn a .cmd file without a shell. Arguments stay in an array so a url with an ampersand cannot be mangled.",
  },
  {
    id: "extract",
    label: "Extract",
    detail:
      "Output is scanned for the first balanced JSON document rather than parsed whole, so progress lines interleaved into stdout cannot break a run. On failure it returns a truncated snippet instead of guessing.",
  },
  {
    id: "normalize",
    label: "Normalize",
    detail:
      "Feed items are rewritten onto four canonical fields. The article url becomes the identity, because titles repeat across outlets and get reworded, and a url is the only value that stays put while the wording moves.",
  },
  {
    id: "diff",
    label: "Diff",
    detail:
      "lib/diff.ts compares the run against the previous snapshot: stories added, stories removed, fields changed with both values kept, plus fields that vanished from every row or came back.",
  },
  {
    id: "health",
    label: "Health",
    detail:
      "lib/health.ts measures field coverage against the most fields this collector has ever produced. That reference is what makes a silent field loss detectable, because a dropped field mathematically cannot hide behind a successful run.",
  },
  {
    id: "stream",
    label: "Stream",
    detail:
      "The console and this page read the same stored snapshots through the same API. Nothing on screen is computed twice, and nothing here is illustrative.",
  },
];

export function Pipeline() {
  const [openId, setOpenId] = useState<string>("health");
  const open = NODES.find((node) => node.id === openId) ?? NODES[0];

  return (
    <div id="pipeline" className="border-t border-line bg-surface-sunken/40">
      <div className="mx-auto w-full max-w-[110rem] px-5 py-20 sm:px-8 sm:py-32">
        <Marker label="Pipeline" value="008" />
        <h2 className="mt-5 max-w-[20ch] font-editorial text-editorial text-ink">
          Behind the stream, the instrument.
        </h2>
        <p className="mt-6 max-w-[46ch] text-[0.98rem] leading-relaxed text-ink-2">
          Everything above is produced by this path. Select a stage to see what it actually does.
        </p>

        <div className="mt-16 grid gap-12 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <ol className="relative">
            <span
              aria-hidden="true"
              className="absolute bottom-2 left-[0.3rem] top-2 w-px bg-line-strong lg:bottom-auto lg:left-0 lg:right-0 lg:top-[0.3rem] lg:h-px lg:w-auto"
            />
            <div className="flex flex-col lg:flex-row lg:justify-between">
              {NODES.map((node, index) => {
                const selected = node.id === openId;
                return (
                  <li key={node.id} className="relative lg:flex-1">
                    <button
                      onClick={() => setOpenId(node.id)}
                      aria-expanded={selected}
                      className="group flex w-full items-center gap-4 py-3 text-left lg:flex-col lg:items-start lg:gap-3 lg:py-0 lg:pt-6"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "relative z-10 size-[0.62rem] shrink-0 rotate-45 border transition-colors lg:absolute lg:-top-[0.31rem] lg:left-0",
                          selected
                            ? "border-accent-solid bg-accent-solid"
                            : "border-line-strong bg-surface group-hover:border-ink-3",
                        )}
                      />
                      <span
                        className={cn(
                          "font-mono text-[0.66rem] uppercase tracking-[0.18em] transition-colors",
                          selected ? "text-ink" : "text-ink-3 group-hover:text-ink-2",
                        )}
                      >
                        <span className="tnum mr-2 text-ink-3/70">{String(index + 1).padStart(2, "0")}</span>
                        {node.label}
                      </span>
                    </button>
                  </li>
                );
              })}
            </div>
          </ol>

          <div className="border-t border-line pt-6 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
            <p className="font-mono text-[0.62rem] uppercase tracking-[0.2em] text-ink-3">Stage / {open.label}</p>
            <p className="mt-4 text-[1.02rem] leading-relaxed text-ink-2">{open.detail}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
