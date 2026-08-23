// The page does not end with a pitch. It returns to the stream and keeps going.

"use client";

import { HeadlineField } from "@/components/site/headline-field";
import { StateDot } from "@/components/site/primitives";
import type { HeadlineItem } from "@/lib/newsroom";

export function Closing({ items, healthy }: { items: HeadlineItem[]; healthy: boolean }) {
  return (
    <div className="border-t border-line">
      <div className="mx-auto w-full max-w-[110rem] px-5 py-24 sm:px-8 sm:py-36">
        <h2 className="font-editorial text-statement text-ink">
          <span className="block">The world</span>
          <span className="block pl-[8vw]">keeps moving.</span>
          <span className="mt-6 block text-ink-3">NewsPulse</span>
          <span className="block pl-[8vw] italic text-accent-solid">keeps watching.</span>
        </h2>
      </div>

      {/* The stream resumes underneath the statement and simply continues. */}
      <HeadlineField items={items} loading={false} />

      <footer className="mx-auto flex w-full max-w-[110rem] flex-wrap items-center gap-x-8 gap-y-4 px-5 py-10 sm:px-8">
        <p className="font-mono text-[0.7rem] uppercase tracking-[0.3em] text-ink">NewsPulse</p>
        <p className="font-mono text-[0.62rem] uppercase tracking-[0.2em] text-ink-3">Live news intelligence</p>
        <p className="ml-auto flex items-center gap-2">
          <StateDot tone={healthy ? "healthy" : "warning"} breathing={healthy} />
          <span className="font-mono text-[0.62rem] uppercase tracking-[0.2em] text-ink-3">
            Pipeline {healthy ? "healthy" : "degraded"}
          </span>
        </p>
        <a
          href="/dashboard"
          className="font-mono text-[0.62rem] uppercase tracking-[0.2em] text-ink-3 transition-colors hover:text-ink"
        >
          Console
        </a>
        <a
          href="https://github.com/vedant7007/pricewatch"
          target="_blank"
          rel="noreferrer"
          className="font-mono text-[0.62rem] uppercase tracking-[0.2em] text-ink-3 transition-colors hover:text-ink"
        >
          Source
        </a>
      </footer>
    </div>
  );
}
