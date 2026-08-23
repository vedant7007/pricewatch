// Shared editorial primitives: section framing, technical labels, and state dots.

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Small monospace tag such as NEWS / 001. Purposeful metadata, never decoration. */
export function Marker({ label, value, className }: { label: string; value?: string; className?: string }) {
  return (
    <span className={cn("font-mono text-[0.65rem] uppercase tracking-[0.18em] text-ink-3", className)}>
      {label}
      {value ? <span className="text-ink-2"> / {value}</span> : null}
    </span>
  );
}

/** Vertical marker running up the left gutter, used to index sections. */
export function SideMarker({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none hidden select-none font-mono text-[0.65rem] uppercase tracking-[0.3em] text-ink-3 lg:block"
      style={{ writingMode: "vertical-rl" }}
    >
      {children}
    </span>
  );
}

const DOT_TONE = {
  live: "bg-accent-solid",
  healthy: "bg-success",
  warning: "bg-warning",
  technical: "bg-technical",
  idle: "bg-ink-3",
} as const;

export function StateDot({
  tone,
  breathing = false,
  className,
}: {
  tone: keyof typeof DOT_TONE;
  breathing?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block size-[0.4rem] rounded-full", DOT_TONE[tone], breathing && "animate-live", className)}
    />
  );
}

/** Full bleed hairline that opens and closes a section. */
export function Rule({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("rule-fade w-full", className)} />;
}

/**
 * Section shell. Padding is deliberately not uniform across the page, so each section
 * passes its own rhythm rather than inheriting one container.
 */
export function Section({
  id,
  children,
  className,
  label,
}: {
  id?: string;
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <section id={id} aria-label={label} className={cn("relative z-10", className)}>
      {children}
    </section>
  );
}
