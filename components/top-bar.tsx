// Slim application top bar with the product mark and a live status indicator.

import { GaugeIcon } from "lucide-react";

export function TopBar() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface-sunken/85 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[92rem] items-center gap-3 px-4 py-3 sm:px-6">
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-line-strong bg-accent-soft text-accent-solid"
        >
          <GaugeIcon className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="text-heading font-semibold tracking-tight text-ink">PriceWatch</p>
          <p className="hidden text-label uppercase text-ink-3 sm:block">Pricing and competitive intelligence</p>
        </div>

        <p className="ml-auto flex items-center gap-2 rounded-full border border-line bg-surface-raised px-2.5 py-1">
          <span aria-hidden="true" className="size-2 animate-pulse-dot rounded-full bg-success" />
          <span className="text-label font-semibold uppercase text-ink-2">Live</span>
        </p>
      </div>
    </header>
  );
}
