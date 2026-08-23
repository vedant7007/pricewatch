// Coverage shift, drawn in type. Word size is its real frequency across current headlines.

"use client";

import { Marker } from "@/components/site/primitives";
import type { TopicView } from "@/lib/newsroom";

export function Coverage({ topic }: { topic: TopicView | null }) {
  const words = topic?.coverage ?? [];

  return (
    <div className="mx-auto w-full max-w-[110rem] px-5 pb-20 sm:px-8 sm:pb-28">
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-t border-line pt-5">
        <Marker label="Coverage" value={String(words.length).padStart(3, "0")} />
        <p className="font-mono text-[0.62rem] uppercase tracking-[0.18em] text-ink-3">
          Size is frequency across the current headlines
        </p>
      </div>

      {words.length === 0 ? (
        <p className="pt-10 text-[0.98rem] text-ink-3">Nothing to weigh yet.</p>
      ) : (
        <div className="flex flex-wrap items-baseline gap-x-7 gap-y-1 pt-10">
          {words.map((entry) => (
            <span
              key={entry.word}
              className="font-editorial leading-[0.95] transition-colors"
              style={{
                // Weight maps to size and to how present the word feels, nothing is decorative.
                fontSize: `clamp(1.4rem, ${1.6 + entry.weight * 6}vw, ${2.2 + entry.weight * 5.5}rem)`,
                color: entry.weight > 0.66 ? "var(--pw-text)" : entry.weight > 0.33 ? "var(--pw-text-2)" : "var(--pw-text-3)",
              }}
              title={`${entry.count} headlines mention ${entry.word}`}
            >
              {entry.word}
              <sup className="tnum ml-1 font-mono text-[0.55rem] align-super text-ink-3">{entry.count}</sup>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
