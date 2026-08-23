// Composes the live surface and owns the one fetch of real collector data it all reads from.

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Closing } from "@/components/site/closing";
import { Coverage } from "@/components/site/coverage";
import { Detection } from "@/components/site/detection";
import { HeadlineField } from "@/components/site/headline-field";
import { HealthInstrument } from "@/components/site/health";
import { Hero } from "@/components/site/hero";
import { SiteNav } from "@/components/site/nav";
import { Pipeline } from "@/components/site/pipeline";
import { SourceLandscape } from "@/components/site/source-landscape";
import { TopicTracker } from "@/components/site/topic-tracker";
import { WhatChanged } from "@/components/site/what-changed";
import type { CollectResponse } from "@/app/api/collect/route";
import type { HistoryResponse } from "@/app/api/history/route";
import type { SourcesResponse } from "@/app/api/sources/route";
import { toTopicView, type TopicView } from "@/lib/newsroom";

const GENERIC_ERROR = "Could not reach the NewsPulse API.";

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...init });
  return (await response.json()) as T;
}

export function Newsroom() {
  const [topics, setTopics] = useState<TopicView[] | null>(null);
  const [activeId, setActiveId] = useState<string>("");
  const [points, setPoints] = useState<Array<{ capturedAt: string; value: number | null }>>([]);
  const [collecting, setCollecting] = useState(false);

  const load = useCallback(async () => {
    try {
      const payload = await getJson<SourcesResponse>("/api/sources");
      if (!payload.ok) return;
      const views = payload.sources.map(toTopicView);
      setTopics(views);
      setActiveId((current) => (current !== "" ? current : (views[0]?.id ?? "")));
    } catch {
      setTopics([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // History is per topic, so it reloads whenever the tracked topic changes.
  useEffect(() => {
    if (activeId === "") return;
    let cancelled = false;

    void (async () => {
      try {
        const payload = await getJson<HistoryResponse>(`/api/history?sourceId=${encodeURIComponent(activeId)}`);
        if (cancelled || !payload.ok) return;
        setPoints(
          payload.data.points.map((point) => ({
            capturedAt: point.capturedAt,
            value: Object.values(point.values)[0] ?? null,
          })),
        );
      } catch {
        if (!cancelled) setPoints([]);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeId]);

  const active = useMemo(
    () => topics?.find((topic) => topic.id === activeId) ?? topics?.[0] ?? null,
    [topics, activeId],
  );

  const collect = useCallback(async () => {
    if (active === null) return;
    setCollecting(true);
    try {
      // The query string is not optional: privacy filter lists block the bare /api/collect
      // path as an analytics endpoint, so the request would never leave the browser.
      const payload = await getJson<CollectResponse>(`/api/collect?run=${encodeURIComponent(active.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceId: active.id }),
      });

      if (!payload.ok) {
        toast.error("Collect failed", { description: payload.error });
      } else {
        for (const result of payload.results) {
          if (result.status === "failed") {
            toast.error(`${result.sourceName} collector failed`, { description: result.error });
            continue;
          }
          const diff = result.diff;
          const changes = diff ? diff.added.length + diff.removed.length + diff.changed.length : 0;
          toast.success(
            `${result.sourceName}: ${result.rowCount} headlines, ${changes === 0 ? "no changes" : `${changes} changes`}`,
          );
        }
      }
    } catch {
      toast.error("Collect failed", { description: GENERIC_ERROR });
    } finally {
      setCollecting(false);
      void load();
    }
  }, [active, load]);

  const loading = topics === null;
  const healthy = active !== null && active.health.fieldCoverage === 100 && active.health.lastStatus !== "failed";

  return (
    <>
      <SiteNav live={!loading && active !== null && !active.isFallback} headlines={active?.totalHeadlines ?? 0} />

      <main>
        <Hero topic={active} loading={loading} />

        <HeadlineField items={active?.headlines ?? []} loading={loading} />

        <TopicTracker
          topics={topics ?? []}
          activeId={active?.id ?? ""}
          onSelect={setActiveId}
          onRefresh={() => void collect()}
          refreshing={collecting}
        />

        <WhatChanged topic={active} />
        <Coverage topic={active} />
        <SourceLandscape topic={active} />

        {/* Everything below here is the machine layer: quieter, slower, more technical. */}
        <Pipeline />
        <Detection />
        <HealthInstrument topic={active} points={points} />

        <Closing items={active?.headlines ?? []} healthy={healthy} />
      </main>
    </>
  );
}
