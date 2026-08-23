// The tracking control: an editor's label, not a search bar.

"use client";

import { Marker, StateDot } from "@/components/site/primitives";
import type { TopicView } from "@/lib/newsroom";
import { cn } from "@/lib/utils";

export function TopicTracker({
  topics,
  activeId,
  onSelect,
  onRefresh,
  refreshing,
}: {
  topics: TopicView[];
  activeId: string;
  onSelect: (id: string) => void;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const active = topics.find((topic) => topic.id === activeId) ?? topics[0];

  return (
    <div id="track" className="mx-auto w-full max-w-[110rem] px-5 py-16 sm:px-8 sm:py-24">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div>
          <Marker label="Track" value={String(topics.findIndex((t) => t.id === activeId) + 1).padStart(3, "0")} />

          {/* The topic itself is the control. Selecting one re-points the whole page. */}
          <div role="radiogroup" aria-label="Tracked topic" className="mt-5 space-y-2">
            {topics.map((topic) => {
              const selected = topic.id === activeId;
              return (
                <button
                  key={topic.id}
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onSelect(topic.id)}
                  className={cn(
                    "block w-full text-left font-editorial text-editorial transition-colors",
                    selected ? "text-ink" : "text-ink-3 hover:text-ink-2",
                  )}
                >
                  {topic.name}
                </button>
              );
            })}
          </div>

          <p className="mt-6 flex items-center gap-2">
            <StateDot tone={active?.isFallback ? "idle" : "live"} breathing={!active?.isFallback} />
            <span className="font-mono text-[0.65rem] uppercase tracking-[0.2em] text-ink-2">
              {active?.isFallback ? "Not yet collected" : "Tracking"}
            </span>
          </p>
        </div>

        <div className="lg:pt-10">
          <p className="max-w-[42ch] text-[1.02rem] leading-relaxed text-ink-2">
            Each topic is one Google News feed, read by a Bright Data Scraper Studio collector defined in
            plain language rather than by selectors. Switching topic switches the feed, not the collector.
          </p>

          <dl className="mt-8 grid grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-4">
            <div className="border-t border-line pt-3">
              <dt className="font-mono text-[0.6rem] uppercase tracking-[0.2em] text-ink-3">Headlines</dt>
              <dd className="tnum mt-1 font-mono text-ink">{String(active?.totalHeadlines ?? 0).padStart(4, "0")}</dd>
            </div>
            <div className="border-t border-line pt-3">
              <dt className="font-mono text-[0.6rem] uppercase tracking-[0.2em] text-ink-3">New</dt>
              <dd className="tnum mt-1 font-mono text-accent-solid">{String(active?.newCount ?? 0).padStart(3, "0")}</dd>
            </div>
            <div className="border-t border-line pt-3">
              <dt className="font-mono text-[0.6rem] uppercase tracking-[0.2em] text-ink-3">Dropped</dt>
              <dd className="tnum mt-1 font-mono text-ink-2">{String(active?.droppedCount ?? 0).padStart(3, "0")}</dd>
            </div>
            <div className="border-t border-line pt-3">
              <dt className="font-mono text-[0.6rem] uppercase tracking-[0.2em] text-ink-3">Outlets</dt>
              <dd className="tnum mt-1 font-mono text-ink">{String(active?.outlets.length ?? 0).padStart(3, "0")}</dd>
            </div>
          </dl>

          <button
            onClick={onRefresh}
            disabled={refreshing}
            className="mt-8 border border-line-strong px-4 py-2 font-mono text-[0.65rem] uppercase tracking-[0.2em] text-ink-2 transition-colors hover:border-ink-3 hover:text-ink disabled:opacity-50"
          >
            {refreshing ? "Collecting" : "Collect now"}
          </button>
          <p className="mt-3 max-w-[40ch] font-mono text-[0.62rem] leading-relaxed text-ink-3">
            Live collection runs the Bright Data CLI, which needs a local runtime. On a deployed instance
            this returns a message saying so rather than pretending.
          </p>
        </div>
      </div>
    </div>
  );
}
