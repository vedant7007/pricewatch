// Price history chart: one themed line per tracked plan, with gaps for snapshots that lacked the row.

"use client";

import { useEffect, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { LineChartIcon } from "lucide-react";
import { Panel, PanelEmpty } from "@/components/panel";
import { absoluteTime, chartTick } from "@/lib/format";
import type { HistoryResponseData } from "@/app/api/history/route";

const SERIES_TOKENS = [
  "--pw-series-1",
  "--pw-series-2",
  "--pw-series-3",
  "--pw-series-4",
  "--pw-series-5",
  "--pw-series-6",
];

/**
 * Recharts needs real colour values, and SVG presentation attributes do not resolve
 * var(). Reading the tokens off the document keeps globals.css the single source of truth
 * instead of duplicating the palette in TypeScript.
 */
function useTokenColors(tokens: string[]): string[] {
  const [colors, setColors] = useState<string[]>([]);

  useEffect(() => {
    const styles = getComputedStyle(document.documentElement);
    setColors(tokens.map((token) => styles.getPropertyValue(token).trim()));
    // Tokens are a module constant, resolving once on mount is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return colors;
}

interface ChartRow {
  capturedAt: string;
  [planKey: string]: string | number | null;
}

function ChartTooltip({
  active,
  payload,
  label,
  priceField,
}: {
  active?: boolean;
  payload?: Array<{ dataKey?: string | number; value?: number | null; color?: string }>;
  label?: string | number;
  priceField: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const points = payload.filter((entry) => typeof entry.value === "number");
  if (points.length === 0) return null;

  return (
    <div className="rounded-lg border border-line-strong bg-surface-raised-2 px-3 py-2 shadow-raised">
      <p className="tnum font-mono text-label uppercase text-ink-3">{absoluteTime(String(label))}</p>
      <ul className="mt-1.5 space-y-1">
        {points.map((entry) => (
          <li key={String(entry.dataKey)} className="flex items-center gap-2 text-body">
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            <span className="text-ink-2">{String(entry.dataKey)}</span>
            <span className="tnum ml-auto pl-3 font-mono font-medium text-ink">{entry.value}</span>
          </li>
        ))}
      </ul>
      <p className="mt-1.5 border-t border-line pt-1.5 text-label uppercase text-ink-3">{priceField}</p>
    </div>
  );
}

export function PriceChart({
  data,
  sourceName,
  delayMs = 0,
}: {
  data: HistoryResponseData;
  sourceName: string;
  delayMs?: number;
}) {
  const colors = useTokenColors(SERIES_TOKENS);
  const gridColor = useTokenColors(["--pw-border-strong"])[0] ?? "rgba(255,255,255,0.16)";
  const axisColor = useTokenColors(["--pw-text-3"])[0] ?? "rgba(255,255,255,0.6)";

  const rows: ChartRow[] = data.points.map((point) => ({ capturedAt: point.capturedAt, ...point.values }));
  const hasSeries = data.keys.length > 0 && rows.length > 0;

  return (
    <Panel
      eyebrow="Price history"
      title={`${sourceName} over time`}
      description={data.priceField ? `Charting the "${data.priceField}" field` : undefined}
      delayMs={delayMs}
    >
      {!hasSeries ? (
        <PanelEmpty
          icon={<LineChartIcon aria-hidden="true" className="size-6" />}
          title="No history yet"
          hint="Two or more collects build a trend line. Run a collect to record the first point."
        />
      ) : (
        <div className="space-y-3">
          <div className="h-64 w-full sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rows} margin={{ top: 8, right: 12, bottom: 4, left: -18 }}>
                <CartesianGrid stroke={gridColor} strokeDasharray="2 6" vertical={false} />
                <XAxis
                  dataKey="capturedAt"
                  tickFormatter={chartTick}
                  tick={{ fill: axisColor, fontSize: 11, fontFamily: "var(--font-mono)" }}
                  tickLine={false}
                  axisLine={{ stroke: gridColor }}
                  minTickGap={24}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11, fontFamily: "var(--font-mono)" }}
                  tickLine={false}
                  axisLine={false}
                  width={56}
                />
                <Tooltip
                  cursor={{ stroke: gridColor, strokeWidth: 1 }}
                  content={<ChartTooltip priceField={data.priceField ?? "price"} />}
                />
                {data.keys.map((key, index) => (
                  <Line
                    key={key}
                    type="monotone"
                    dataKey={key}
                    name={key}
                    stroke={colors[index % colors.length] ?? axisColor}
                    strokeWidth={2}
                    // A missing row must break the line, never drop it to zero.
                    connectNulls={false}
                    dot={{ r: 2.5, strokeWidth: 0 }}
                    activeDot={{ r: 4 }}
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>

          <ul className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-line pt-3">
            {data.keys.map((key, index) => (
              <li key={key} className="flex items-center gap-1.5 text-body text-ink-2">
                <span
                  aria-hidden="true"
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: colors[index % colors.length] }}
                />
                {key}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}
