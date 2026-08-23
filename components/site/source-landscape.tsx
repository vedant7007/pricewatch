// The outlets currently publishing on this topic, as a typographic field rather than logos.

"use client";

import { Marker, Rule } from "@/components/site/primitives";
import { relativeTime } from "@/lib/format";
import type { TopicView } from "@/lib/newsroom";

export function SourceLandscape({ topic }: { topic: TopicView | null }) {
  const outlets = topic?.outlets ?? [];

  return (
    <div id="sources" className="mx-auto w-full max-w-[110rem] px-5 sm:px-8">
      <Rule />
      <div className="py-16 sm:py-24">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <Marker label="Sources" value={String(outlets.length).padStart(3, "0")} />
            <h2 className="mt-5 max-w-[16ch] font-editorial text-editorial text-ink">
              Who is carrying the story.
            </h2>
          </div>
          <p className="max-w-[34ch] text-[0.95rem] leading-relaxed text-ink-2">
            Outlets are not configured anywhere. They are whoever the feed returned on the last collect,
            counted as the headlines came in.
          </p>
        </div>

        {outlets.length === 0 ? (
          <p className="pt-12 text-[0.98rem] text-ink-3">No outlets yet.</p>
        ) : (
          <ul className="mt-12">
            {outlets.slice(0, 16).map((outlet, index) => (
              <li
                key={outlet.name}
                className="group grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-baseline gap-4 border-t border-line py-4 transition-colors hover:bg-surface-raised/40 sm:grid-cols-[4.5rem_minmax(0,1fr)_8rem_8rem]"
              >
                <span className="tnum font-mono text-[0.62rem] uppercase tracking-[0.18em] text-ink-3">
                  {String(index + 1).padStart(2, "0")}
                </span>

                {/* Prominence tracks share of coverage, so the leading outlets read largest. */}
                <span
                  className="font-editorial leading-none text-ink transition-colors group-hover:text-accent-solid"
                  style={{ fontSize: `clamp(1.35rem, ${1.4 + outlet.share * 9}vw, ${1.7 + outlet.share * 7}rem)` }}
                >
                  {outlet.name}
                </span>

                <span className="tnum justify-self-end font-mono text-[0.72rem] text-ink-2 sm:justify-self-start">
                  {String(outlet.headlines).padStart(3, "0")}
                  <span className="ml-1 text-ink-3">hl</span>
                </span>

                <span className="tnum hidden justify-self-end font-mono text-[0.68rem] text-ink-3 sm:block">
                  {outlet.newest ? (relativeTime(outlet.newest) ?? "recent") : "unknown"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
