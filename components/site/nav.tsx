// Publication masthead rather than a product navbar.

"use client";

import { Marker, StateDot } from "@/components/site/primitives";

const LINKS = [
  { href: "#track", label: "Track" },
  { href: "#changed", label: "Changed" },
  { href: "#sources", label: "Sources" },
  { href: "#pipeline", label: "Pipeline" },
];

export function SiteNav({ live, headlines }: { live: boolean; headlines: number }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/85 backdrop-blur-sm">
      <nav aria-label="Primary" className="mx-auto flex w-full max-w-[110rem] items-center gap-6 px-5 py-3 sm:px-8">
        <a href="#top" className="font-mono text-[0.72rem] uppercase tracking-[0.3em] text-ink">
          NewsPulse
        </a>

        <ul className="hidden items-center gap-6 md:flex">
          {LINKS.map((link) => (
            <li key={link.href}>
              <a
                href={link.href}
                className="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-ink-3 transition-colors hover:text-ink"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="ml-auto flex items-center gap-5">
          <Marker label="Headlines" value={String(headlines).padStart(4, "0")} className="hidden sm:inline" />
          <p className="flex items-center gap-2" aria-live="polite">
            <StateDot tone={live ? "live" : "idle"} breathing={live} />
            <span className="font-mono text-[0.65rem] uppercase tracking-[0.2em] text-ink-2">
              {live ? "Live" : "Idle"}
            </span>
          </p>
          <a
            href="/dashboard"
            className="border border-line-strong px-3 py-1.5 font-mono text-[0.65rem] uppercase tracking-[0.18em] text-ink-2 transition-colors hover:border-ink-3 hover:text-ink"
          >
            Console
          </a>
        </div>
      </nav>
    </header>
  );
}
