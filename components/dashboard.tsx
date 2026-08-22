// Dashboard orchestrator: loads the real APIs, owns view and refresh state, composes every panel.

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ActivityIcon, Loader2Icon, RotateCwIcon } from "lucide-react";
import { toast } from "sonner";
import { ChangesFeed } from "@/components/changes-feed";
import { ComparisonTable } from "@/components/comparison-table";
import { DemoControls, type DemoStep } from "@/components/demo-controls";
import { HealthCard } from "@/components/health-card";
import { Panel, PanelError, PanelSkeleton } from "@/components/panel";
import { PriceChart } from "@/components/price-chart";
import { PricingTable } from "@/components/pricing-table";
import { SourceSwitcher, type SwitcherOption } from "@/components/source-switcher";
import { TopBar, type OverallStatus } from "@/components/top-bar";
import { Button } from "@/components/ui/button";
import type { CollectResponse } from "@/app/api/collect/route";
import type { HistoryResponse, HistoryResponseData } from "@/app/api/history/route";
import type { ScenarioResponse } from "@/app/api/dev/scenario/route";
import type { SourceSummary, SourcesResponse } from "@/app/api/sources/route";

/** Every remote panel is in exactly one of these three states, so no panel can render blank. */
type Remote<T> = { status: "loading" } | { status: "error"; error: string } | { status: "ready"; data: T };

const COMPARE = "compare";
const GENERIC_ERROR = "Could not reach the PriceWatch API. Is the dev server still running?";

/**
 * Only a deployed demo instance auto seeds. Written as a literal so the bundler folds it,
 * and deliberately not keyed on NODE_ENV: a local dev store holds real collected history
 * and must never be rebuilt from under the user.
 */
const AUTO_SEED_DEMO = process.env.NEXT_PUBLIC_PRICEWATCH_DEMO === "1";

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...init });
  return (await response.json()) as T;
}

export function Dashboard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const view = searchParams.get("view") ?? "";

  const [sources, setSources] = useState<Remote<SourceSummary[]>>({ status: "loading" });
  const [histories, setHistories] = useState<Record<string, Remote<HistoryResponseData>>>({});
  const [running, setRunning] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  /**
   * The full skeleton layout belongs to the first load only. Every later reload keeps the
   * current data on screen and swaps it in place, so pressing Refresh does not collapse the
   * grid and the source switcher back into placeholders.
   */
  const loadSources = useCallback(async () => {
    let hadData = false;
    setSources((current) => {
      hadData = current.status === "ready";
      return current.status === "ready" ? current : { status: "loading" };
    });
    if (hadData) setRefreshing(true);

    try {
      const payload = await getJson<SourcesResponse>("/api/sources");
      if (payload.ok) setSources({ status: "ready", data: payload.sources });
      // A failed reload must not throw away data that is already on screen.
      else setSources((current) => (current.status === "ready" ? current : { status: "error", error: payload.error }));
    } catch {
      setSources((current) => (current.status === "ready" ? current : { status: "error", error: GENERIC_ERROR }));
    } finally {
      setRefreshing(false);
    }
  }, []);

  const loadHistory = useCallback(async (sourceId: string) => {
    // Same rule as the sources reload: only the first fetch for a series shows a skeleton,
    // later fetches update the chart in place.
    setHistories((current) =>
      current[sourceId]?.status === "ready" ? current : { ...current, [sourceId]: { status: "loading" } },
    );
    try {
      const payload = await getJson<HistoryResponse>(`/api/history?sourceId=${encodeURIComponent(sourceId)}`);
      setHistories((current) => {
        if (payload.ok) return { ...current, [sourceId]: { status: "ready", data: payload.data } };
        return current[sourceId]?.status === "ready"
          ? current
          : { ...current, [sourceId]: { status: "error", error: payload.error } };
      });
    } catch {
      setHistories((current) =>
        current[sourceId]?.status === "ready"
          ? current
          : { ...current, [sourceId]: { status: "error", error: GENERIC_ERROR } },
      );
    }
  }, []);

  useEffect(() => {
    void loadSources();
  }, [loadSources]);

  // Load a history series for every known source, so switching views is instant.
  useEffect(() => {
    if (sources.status !== "ready") return;
    for (const source of sources.data) void loadHistory(source.id);
  }, [sources, loadHistory]);

  const options: SwitcherOption[] = useMemo(() => {
    const list = sources.status === "ready" ? sources.data.map((s) => ({ value: s.id, label: s.name })) : [];
    return list.length > 1 ? [...list, { value: COMPARE, label: "Compare" }] : list;
  }, [sources]);

  // Fall back to the first source when the URL asks for a view that does not exist.
  const activeView =
    view === COMPARE || options.some((option) => option.value === view) ? view : (options[0]?.value ?? "");
  const compare = activeView === COMPARE;

  const setView = (next: string) => {
    router.replace(`/?view=${encodeURIComponent(next)}`, { scroll: false });
  };

  const refresh = useCallback(
    async (target: string | "all") => {
      setRunning(target);
      const body = target === "all" ? {} : { sourceId: target };
      try {
        // The query string is not optional. Common privacy filter lists block the bare
        // path "/api/collect" as an analytics endpoint, which makes the request fail in
        // the browser before it is ever sent. The parameter also busts any cache.
        const payload = await getJson<CollectResponse>(`/api/collect?run=${encodeURIComponent(target)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });

        if (!payload.ok) {
          toast.error("Collection failed", { description: payload.error });
        } else {
          for (const result of payload.results) {
            if (result.status === "failed") {
              toast.error(`${result.sourceName} collector failed`, { description: result.error });
              continue;
            }
            const diff = result.diff;
            const changes = diff ? diff.added.length + diff.removed.length + diff.changed.length : 0;
            const summary = diff?.isBaseline
              ? `first snapshot, ${result.rowCount} plans tracked`
              : changes === 0
                ? "no changes"
                : `${changes} change${changes === 1 ? "" : "s"}`;
            toast.success(`${result.sourceName} updated, ${summary}`);
          }
        }
      } catch {
        toast.error("Collection failed", { description: GENERIC_ERROR });
      } finally {
        // Always clears, so a failure can never leave a control spinning forever.
        setRunning(null);
        void loadSources();
      }
    },
    [loadSources],
  );

  /** Stages the dev only demo sequence, then reloads every panel so the change is visible. */
  const runScenario = useCallback(async (sourceId: string, step: DemoStep, options?: { silent?: boolean }) => {
    try {
      const payload = await getJson<ScenarioResponse>("/api/dev/scenario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceId, step }),
      });

      if (!payload.ok) {
        toast.error("Demo step failed", { description: payload.error });
        return;
      }

      const message =
        payload.step === "degrade"
          ? `Demo: extraction degraded, "${payload.missingField}" is missing`
          : payload.step === "recover"
            ? `Demo: "${payload.missingField}" recovered on the next collect`
            : "Demo: collector reset to a healthy baseline";

      // A silent run is part of a batch, the caller announces and reloads once at the end.
      if (options?.silent) return;

      if (payload.step === "degrade") toast.warning(message);
      else toast.success(message);

      await loadSources();
      await loadHistory(sourceId);
    } catch {
      if (!options?.silent) toast.error("Demo step failed", { description: GENERIC_ERROR });
    }
  }, [loadSources, loadHistory]);

  /**
   * A serverless deployment keeps its store in a per instance temp directory, so a cold
   * start has no history and live collection cannot run there. Seed the healthy baseline
   * once so the first thing a visitor sees is a populated dashboard rather than four empty
   * panels and a Refresh button that cannot succeed.
   */
  const seededOnce = useRef(false);
  useEffect(() => {
    if (!AUTO_SEED_DEMO || seededOnce.current) return;
    if (sources.status !== "ready" || sources.data.length === 0) return;

    seededOnce.current = true;
    const unseeded = sources.data.filter((source) => source.health.totalRuns === 0);
    if (unseeded.length === 0) return;

    void (async () => {
      // Sequential, because the JSON store serializes writes anyway, then one reload for all.
      for (const source of unseeded) await runScenario(source.id, "healthy", { silent: true });
      await loadSources();
      for (const source of unseeded) await loadHistory(source.id);
    })();
  }, [sources, runScenario, loadSources, loadHistory]);

  const visible: SourceSummary[] =
    sources.status === "ready"
      ? compare
        ? sources.data
        : sources.data.filter((source) => source.id === activeView)
      : [];

  const busy = (sourceId: string) => running === sourceId || running === "all";

  /** Worst last status wins, so the header can never look healthier than the collectors are. */
  const overallStatus: OverallStatus = useMemo(() => {
    if (sources.status !== "ready") return "idle";
    const statuses = sources.data.map((source) => source.health.lastStatus);
    if (statuses.every((status) => status === null)) return "idle";
    if (statuses.includes("failed")) return "failed";
    if (statuses.includes("partial")) return "partial";
    return statuses.includes("ok") ? "ok" : "idle";
  }, [sources]);

  const renderChart = (source: SourceSummary, delayMs: number) => {
    const history = histories[source.id] ?? { status: "loading" as const };
    if (history.status === "loading") {
      return (
        <Panel title={`${source.name} over time`} eyebrow="Price history" delayMs={delayMs}>
          <PanelSkeleton lines={6} />
        </Panel>
      );
    }
    if (history.status === "error") {
      return (
        <Panel title={`${source.name} over time`} eyebrow="Price history" delayMs={delayMs}>
          <PanelError message={history.error} onRetry={() => void loadHistory(source.id)} />
        </Panel>
      );
    }
    return <PriceChart data={history.data} sourceName={source.name} delayMs={delayMs} />;
  };

  return (
    <>
      <TopBar status={overallStatus} />
      <main className="mx-auto flex w-full max-w-[92rem] flex-col gap-5 px-4 pb-16 pt-5 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {sources.status === "ready" && options.length > 0 ? (
            <SourceSwitcher options={options} value={activeView} onChange={setView} />
          ) : (
            <div className="h-11 w-64 animate-pulse rounded-xl bg-surface-raised" />
          )}

          {/* Subtle in place signal, so a reload never collapses the layout into skeletons. */}
          {refreshing ? (
            <span
              role="status"
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-raised px-2.5 py-1 text-label font-semibold uppercase text-ink-3"
            >
              <Loader2Icon aria-hidden="true" className="size-3 animate-spin" />
              Updating
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Written as a literal rather than through the shared constant so the bundler can
              fold it and tree shake DemoControls out of a build that has not opted in. */}
          {(process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_PRICEWATCH_DEMO === "1") &&
          visible.length > 0 ? (
            <DemoControls
              disabled={running !== null}
              onRun={(step) => runScenario(visible[0].id, step)}
            />
          ) : null}

          <Button onClick={() => void refresh("all")} disabled={running !== null} aria-label="Refresh all sources">
            {running === "all" ? (
              <Loader2Icon aria-hidden="true" className="animate-spin" />
            ) : (
              <RotateCwIcon aria-hidden="true" />
            )}
            {running === "all" ? "Collecting" : "Refresh all"}
          </Button>
        </div>
      </div>

      {sources.status === "loading" ? (
        <div className="grid min-w-0 gap-5 lg:grid-cols-3">
          <Panel title="Collector health" eyebrow="Loading" className="lg:col-span-2">
            <PanelSkeleton lines={5} />
          </Panel>
          <Panel title="Changes" eyebrow="Loading">
            <PanelSkeleton lines={4} />
          </Panel>
          <Panel title="Price history" eyebrow="Loading" className="lg:col-span-3">
            <PanelSkeleton lines={6} />
          </Panel>
          <Panel title="Latest snapshot" eyebrow="Loading" className="lg:col-span-3">
            <PanelSkeleton lines={4} />
          </Panel>
        </div>
      ) : sources.status === "error" ? (
        <Panel title="Dashboard" eyebrow="Error">
          <PanelError message={sources.error} onRetry={() => void loadSources()} />
        </Panel>
      ) : visible.length === 0 ? (
        <Panel title="No sources configured" eyebrow="Setup">
          <PanelError message="No sources are configured. Add collector ids to .env.local and restart the dev server." />
        </Panel>
      ) : compare ? (
        <div className="space-y-5">
          <div className="grid min-w-0 gap-5 lg:grid-cols-2">
            {visible.map((source, index) => (
              <HealthCard
                key={source.id}
                source={source}
                onRefresh={() => void refresh(source.id)}
                isRefreshing={busy(source.id)}
                delayMs={index * 60}
              />
            ))}
          </div>
          {/* One aligned table replaces the two independent stacks, so the comparison is
              actually made rather than left to the reader. */}
          {visible.length >= 2 ? (
            <ComparisonTable a={visible[0]} b={visible[1]} delayMs={120} />
          ) : (
            <div className="grid min-w-0 gap-5 lg:grid-cols-2">
              {visible.map((source, index) => (
                <PricingTable
                  key={source.id}
                  rows={source.latestRows}
                  sourceName={source.name}
                  delayMs={index * 60 + 120}
                />
              ))}
            </div>
          )}
          <div className="grid min-w-0 gap-5 lg:grid-cols-2">
            {visible.map((source, index) => (
              <div key={source.id} className="min-w-0">{renderChart(source, index * 60 + 180)}</div>
            ))}
          </div>
          <div className="grid min-w-0 gap-5 lg:grid-cols-2">
            {visible.map((source, index) => (
              <ChangesFeed
                key={source.id}
                diff={source.latestDiff}
                sourceName={source.name}
                hasSnapshot={source.latestSnapshotAt !== null}
                delayMs={index * 60 + 240}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="grid min-w-0 gap-5 lg:grid-cols-3">
          <div className="min-w-0 lg:col-span-2">
            <HealthCard
              source={visible[0]}
              onRefresh={() => void refresh(visible[0].id)}
              isRefreshing={busy(visible[0].id)}
            />
          </div>
          <div className="min-w-0 lg:col-span-1">
            <ChangesFeed diff={visible[0].latestDiff} sourceName={visible[0].name} hasSnapshot={visible[0].latestSnapshotAt !== null} delayMs={80} />
          </div>
          <div className="min-w-0 lg:col-span-3">{renderChart(visible[0], 140)}</div>
          <div className="min-w-0 lg:col-span-3">
            <PricingTable rows={visible[0].latestRows} sourceName={visible[0].name} delayMs={200} />
          </div>
        </div>
      )}

        <p className="flex items-center gap-2 pt-2 text-body text-ink-3">
          <ActivityIcon aria-hidden="true" className="size-3.5" />
          Data collected through Bright Data Scraper Studio collectors, invoked by the Bright Data CLI.
        </p>
      </main>
    </>
  );
}
