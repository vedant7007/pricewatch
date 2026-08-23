// The detection sequence: what actually happens when extraction quietly degrades.

"use client";

import { useEffect, useRef, useState } from "react";
import { Marker, StateDot } from "@/components/site/primitives";
import { cn } from "@/lib/utils";

type Tone = "healthy" | "warning" | "technical" | "signal";

interface Beat {
  clock: string;
  line: string;
  detail?: string;
  tone: Tone;
  coverage: number;
}

/**
 * The sequence narrates detection and recovery, which is what this system does. It does not
 * claim the collector repairs itself: the CLI heal flow previews a fix and does not publish
 * it, so that claim is not made anywhere in this product.
 */
const BEATS: Beat[] = [
  { clock: "22:03:11", line: "Collect complete", detail: "100 headlines, 4 of 4 fields", tone: "healthy", coverage: 100 },
  { clock: "22:03:14", line: "Source structure changed", detail: "Feed shape differs from the previous run", tone: "technical", coverage: 100 },
  { clock: "22:03:15", line: "Run succeeded", detail: "HTTP 200, valid JSON, expected row count", tone: "technical", coverage: 100 },
  { clock: "22:03:15", line: "Field absent on every row", detail: "published", tone: "warning", coverage: 75 },
  { clock: "22:03:16", line: "Coverage below historical maximum", detail: "3 of 4 fields, 75 percent", tone: "signal", coverage: 75 },
  { clock: "22:03:16", line: "Degraded, field named", detail: "The run looked healthy. It was not.", tone: "signal", coverage: 75 },
  { clock: "22:06:02", line: "Field returned", detail: "published present again on every row", tone: "healthy", coverage: 100 },
  { clock: "22:06:02", line: "Recovered, coverage restored", detail: "4 of 4 fields, 100 percent", tone: "healthy", coverage: 100 },
];

const TONE_TEXT: Record<Tone, string> = {
  healthy: "text-success",
  warning: "text-warning",
  technical: "text-technical",
  signal: "text-accent-solid",
};

const TONE_DOT: Record<Tone, "healthy" | "warning" | "technical" | "live"> = {
  healthy: "healthy",
  warning: "warning",
  technical: "technical",
  signal: "live",
};

export function Detection() {
  const [step, setStep] = useState(0);
  const [running, setRunning] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!running) return;
    if (step >= BEATS.length - 1) {
      setRunning(false);
      return;
    }
    timer.current = window.setTimeout(() => setStep((current) => current + 1), 1100);
    return () => window.clearTimeout(timer.current);
  }, [running, step]);

  const visible = BEATS.slice(0, step + 1);
  const current = BEATS[step];

  const start = () => {
    setStep(0);
    setRunning(true);
  };

  return (
    <div className="border-t border-line">
      <div className="mx-auto w-full max-w-[110rem] px-5 py-20 sm:px-8 sm:py-32">
        <div className="grid gap-14 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)]">
          <div>
            <Marker label="Detect" value="009" />
            <h2 className="mt-5 max-w-[18ch] font-editorial text-editorial text-ink">
              A broken scraper does not crash.
            </h2>
            <p className="mt-6 max-w-[38ch] text-[0.98rem] leading-relaxed text-ink-2">
              It returns a 200, valid JSON and a normal row count, with one field quietly gone. That is the
              failure this instrument is built to catch, and the only reason it can is that coverage is
              measured against the collector&apos;s own history rather than a schema someone declared.
            </p>

            <button
              onClick={start}
              disabled={running}
              className="mt-8 border border-line-strong px-4 py-2 font-mono text-[0.65rem] uppercase tracking-[0.2em] text-ink-2 transition-colors hover:border-ink-3 hover:text-ink disabled:opacity-50"
            >
              {running ? "Running" : "Replay sequence"}
            </button>
          </div>

          <div>
            {/* Coverage reads as a rule that loses part of itself, not as a progress bar. */}
            <div className="flex items-baseline justify-between border-b border-line pb-3">
              <span className="font-mono text-[0.62rem] uppercase tracking-[0.2em] text-ink-3">Field coverage</span>
              <span className={cn("tnum font-mono text-[1.6rem]", current.coverage < 100 ? "text-accent-solid" : "text-ink")}>
                {current.coverage}%
              </span>
            </div>
            <div className="mt-3 h-px w-full bg-line-strong">
              <div
                className={cn(
                  "h-px transition-[width] duration-700 ease-out",
                  current.coverage < 100 ? "bg-accent-solid" : "bg-success",
                )}
                style={{ width: `${current.coverage}%` }}
              />
            </div>

            <ol className="mt-8 space-y-0" aria-live="polite">
              {visible.map((beat, index) => (
                <li
                  key={`${beat.clock}-${index}`}
                  className="animate-arrive grid grid-cols-[5.5rem_1rem_minmax(0,1fr)] items-baseline gap-3 border-b border-line/60 py-3"
                >
                  <span className="tnum font-mono text-[0.68rem] text-ink-3">{beat.clock}</span>
                  <StateDot tone={TONE_DOT[beat.tone]} className="translate-y-[-0.15rem]" />
                  <span>
                    <span className={cn("font-mono text-[0.72rem] uppercase tracking-[0.14em]", TONE_TEXT[beat.tone])}>
                      {beat.line}
                    </span>
                    {beat.detail ? (
                      <span className="ml-3 font-mono text-[0.68rem] text-ink-3">{beat.detail}</span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ol>

            <p className="mt-6 max-w-[52ch] font-mono text-[0.62rem] leading-relaxed text-ink-3">
              Detection and recovery are real and reproducible. Repair is not claimed: the collector is
              fixed by a person, and this instrument is what tells them to.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
