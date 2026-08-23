// What changed since the last collect. Each state gets its own behaviour, not its own card.

"use client";

import { Marker, Rule } from "@/components/site/primitives";
import type { TopicView } from "@/lib/newsroom";

export function WhatChanged({ topic }: { topic: TopicView | null }) {
  const diff = topic?.diff ?? null;
  const added = diff?.added ?? [];
  const removed = diff?.removed ?? [];
  const changed = diff?.changed ?? [];
  const total = added.length + removed.length + changed.length;

  return (
    <div id="changed" className="mx-auto w-full max-w-[110rem] px-5 sm:px-8">
      <Rule />
      <div className="grid gap-x-12 gap-y-10 py-16 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,2fr)] sm:py-24">
        <div>
          <Marker label="Changed" value={String(total).padStart(3, "0")} />
          <h2 className="mt-5 font-editorial text-editorial text-ink">
            What moved since
            <br />
            the last scan.
          </h2>
          <p className="mt-6 max-w-[34ch] text-[0.98rem] leading-relaxed text-ink-2">
            Stories are matched across runs by their article url, so a reworded headline registers as a
            change on the same story rather than one story leaving and another arriving.
          </p>
        </div>

        <div className="space-y-12">
          {/* NEW: arrives from the side, one after another. */}
          <div>
            <p className="flex items-baseline gap-3 border-b border-line pb-2">
              <span className="font-mono text-[0.62rem] uppercase tracking-[0.2em] text-accent-solid">New</span>
              <span className="tnum font-mono text-[0.62rem] text-ink-3">{String(added.length).padStart(3, "0")}</span>
            </p>
            {added.length === 0 ? (
              <p className="pt-4 text-[0.95rem] text-ink-3">Nothing new since the last scan.</p>
            ) : (
              <ul className="pt-2">
                {added.slice(0, 6).map((row, index) => (
                  <li
                    key={row.key}
                    className="animate-arrive border-b border-line/60 py-3 text-[1.05rem] text-ink"
                    style={{ animationDelay: `${index * 90}ms` }}
                  >
                    {row.headline_title ?? row.key}
                    <span className="ml-3 font-mono text-[0.62rem] uppercase tracking-[0.16em] text-ink-3">
                      {row.source_or_site}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* SHIFTED: the old wording stays visible next to the new one. */}
          <div>
            <p className="flex items-baseline gap-3 border-b border-line pb-2">
              <span className="font-mono text-[0.62rem] uppercase tracking-[0.2em] text-warning">Shifted</span>
              <span className="tnum font-mono text-[0.62rem] text-ink-3">{String(changed.length).padStart(3, "0")}</span>
            </p>
            {changed.length === 0 ? (
              <p className="pt-4 text-[0.95rem] text-ink-3">No story changed its wording.</p>
            ) : (
              <ul className="pt-2">
                {changed.slice(0, 5).map((row) => (
                  <li key={row.key} className="border-b border-line/60 py-3">
                    {row.changes.map((change) => (
                      <p key={change.field} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <span className="font-mono text-[0.6rem] uppercase tracking-[0.18em] text-ink-3">
                          {change.field}
                        </span>
                        <span className="text-[0.95rem] text-ink-3 line-through decoration-ink-3/50">
                          {change.from}
                        </span>
                        <span className="text-[1.02rem] text-ink">{change.to}</span>
                      </p>
                    ))}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* DROPPED: recedes, lower contrast, struck through. */}
          <div>
            <p className="flex items-baseline gap-3 border-b border-line pb-2">
              <span className="font-mono text-[0.62rem] uppercase tracking-[0.2em] text-ink-3">Dropped</span>
              <span className="tnum font-mono text-[0.62rem] text-ink-3">{String(removed.length).padStart(3, "0")}</span>
            </p>
            {removed.length === 0 ? (
              <p className="pt-4 text-[0.95rem] text-ink-3">No story fell out of coverage.</p>
            ) : (
              <ul className="pt-2">
                {removed.slice(0, 6).map((row, index) => (
                  <li
                    key={row.key}
                    className="border-b border-line/60 py-3 text-[1rem] text-ink-3/70 line-through decoration-ink-3/30"
                    style={{ opacity: 1 - index * 0.1 }}
                  >
                    {row.headline_title ?? row.key}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
