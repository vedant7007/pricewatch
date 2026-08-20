// Development only demo strip that walks the collector health card through healthy, degraded and recovered.

"use client";

import { useState } from "react";
import { HeartPulseIcon, Loader2Icon, SparklesIcon, TriangleAlertIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type DemoStep = "healthy" | "degrade" | "recover";

const STEPS: Array<{ step: DemoStep; label: string; icon: typeof HeartPulseIcon; tone: string }> = [
  { step: "healthy", label: "Healthy", icon: HeartPulseIcon, tone: "hover:text-success" },
  { step: "degrade", label: "Degrade", icon: TriangleAlertIcon, tone: "hover:text-warning" },
  { step: "recover", label: "Recover", icon: SparklesIcon, tone: "hover:text-success" },
];

export function DemoControls({
  onRun,
  disabled,
}: {
  onRun: (step: DemoStep) => Promise<void>;
  disabled: boolean;
}) {
  const [running, setRunning] = useState<DemoStep | null>(null);

  const handle = async (step: DemoStep) => {
    setRunning(step);
    try {
      await onRun(step);
    } finally {
      setRunning(null);
    }
  };

  return (
    <div
      role="group"
      aria-label="Demo mode controls"
      className="flex flex-wrap items-center gap-1.5 rounded-xl border border-dashed border-line-strong bg-surface-sunken/60 px-2 py-1.5"
    >
      <span className="px-1 text-label font-semibold uppercase tracking-widest text-ink-3">Demo mode</span>
      {STEPS.map(({ step, label, icon: Icon, tone }) => (
        <Button
          key={step}
          size="xs"
          variant="ghost"
          disabled={disabled || running !== null}
          onClick={() => void handle(step)}
          aria-label={`Demo: ${label}`}
          className={cn("text-ink-2", tone)}
        >
          {running === step ? (
            <Loader2Icon aria-hidden="true" className="animate-spin" />
          ) : (
            <Icon aria-hidden="true" />
          )}
          {label}
        </Button>
      ))}
    </div>
  );
}
