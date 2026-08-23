// Editorial hero: an enormous statement wrapped in live metadata from the real collector.

"use client";

import { Marker, Rule, StateDot } from "@/components/site/primitives";
import type { TopicView } from "@/lib/newsroom";
import { absoluteTime, relativeTime } from "@/lib/format";

function Metric({ label, value, tone }: { label: string; value: string; tone?: "signal" | "plain" }) {
  return (
    <div className="border-t border-line pt-3">
      <p className="font-mono text-[0.62rem] uppercase tracking-[0.2em] text-ink-3">{label}</p>
      <p
        className={
          tone === "signal"
            ? "tnum mt-1 font-mono text-[1.35rem] text-accent-solid"
            : "tnum mt-1 font-mono text-[1.35rem] text-ink"
        }
      >
        {value}
      </p>
    </div>
  );
}

export function Hero({ topic, loading }: { topic: TopicView | null; loading: boolean }) {
  const headlines = topic?.totalHeadlines ?? 0;
  const outlets = topic?.outlets.length ?? 0;
  const lastRun = topic?.latestRun ?? null;

  return (
    <div id="top" className="relative mx-auto w-full max-w-[110rem] px-5 pb-16 pt-16 sm:px-8 sm:pt-24">
      <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2">
        <Marker label="News" value="001" />
        <p className="flex items-center gap-2">
          <StateDot tone={loading ? "idle" : "live"} breathing={!loading} />
          <span className="font-mono text-[0.65rem] uppercase tracking-[0.2em] text-ink-2">
            {loading ? "Connecting" : "Watching"}
          </span>
        </p>
        <p className="font-mono text-[0.65rem] uppercase tracking-[0.2em] text-ink-3">
          {topic ? topic.name : "No topic"}
        </p>
      </div>

      {/*
        The statement is set as one editorial block with a deliberately tight leading. The
        last line carries the emphasis, because the product is about the present tense.
      */}
      <h1 className="mt-10 font-editorial text-hero text-ink">
        <span className="block">What the world</span>
        <span className="block pl-[6vw]">is saying</span>
        <span className="block italic text-accent-solid">right now.</span>
      </h1>

      <div className="mt-14 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(4,minmax(0,1fr))]">
        <p className="max-w-[38ch] text-[1.02rem] leading-relaxed text-ink-2">
          NewsPulse watches a topic continuously. It reports what appeared, what dropped off, and what
          was reworded, and it shows the health of the extraction underneath while it does it.
        </p>

        <Metric label="Headlines" value={loading ? "----" : String(headlines).padStart(5, "0")} />
        <Metric label="Sources" value={loading ? "---" : String(outlets).padStart(3, "0")} />
        <Metric
          label="Field coverage"
          value={loading ? "---" : `${topic?.health.fieldCoverage ?? 0}%`}
          tone={topic && topic.health.fieldCoverage < 100 ? "signal" : "plain"}
        />
        <div className="border-t border-line pt-3">
          <p className="font-mono text-[0.62rem] uppercase tracking-[0.2em] text-ink-3">Last collect</p>
          <p className="tnum mt-1 font-mono text-[1.35rem] text-ink" title={absoluteTime(lastRun)}>
            {loading ? "--:--" : (relativeTime(lastRun) ?? "never")}
          </p>
        </div>
      </div>

      <Rule className="mt-14" />
    </div>
  );
}
