// The live headline field: several lanes at different speeds, carrying real scraped stories.

"use client";

import { useMemo } from "react";
import type { HeadlineItem, HeadlineState } from "@/lib/newsroom";
import { toLanes } from "@/lib/newsroom";
import { cn } from "@/lib/utils";

const STATE_LABEL: Record<HeadlineState, string> = {
  new: "New",
  active: "Active",
  dropped: "Dropped",
};

/** Lane speeds differ so the field never reads as one rigid conveyor. */
const LANE_SECONDS = [96, 132, 112, 148];

function Item({ item }: { item: HeadlineItem }) {
  const body = (
    <>
      <span
        className={cn(
          "shrink-0 font-mono text-[0.6rem] uppercase tracking-[0.2em]",
          item.state === "new" && "text-accent-solid",
          item.state === "active" && "text-ink-3",
          item.state === "dropped" && "text-ink-3/60",
        )}
      >
        {STATE_LABEL[item.state]}
      </span>
      <span
        className={cn(
          "shrink-0 whitespace-nowrap text-[1.05rem] transition-colors",
          item.state === "new" && "text-ink",
          item.state === "active" && "text-ink-2 group-hover/item:text-ink",
          item.state === "dropped" && "text-ink-3/70 line-through decoration-ink-3/40",
        )}
      >
        {item.headline}
      </span>
      <span className="shrink-0 font-mono text-[0.62rem] uppercase tracking-[0.16em] text-ink-3">
        {item.source}
        {item.age ? <span className="text-ink-3/70"> · {item.age}</span> : null}
      </span>
      <span aria-hidden="true" className="shrink-0 text-ink-3/30">
        /
      </span>
    </>
  );

  const shared = "group/item flex shrink-0 items-baseline gap-3 px-5";

  if (item.url === "") return <span className={shared}>{body}</span>;

  return (
    <a
      href={item.url}
      target="_blank"
      rel="noreferrer"
      className={cn(shared, "outline-offset-4 hover:bg-surface-raised/60")}
    >
      {body}
    </a>
  );
}

function Lane({ items, seconds, reverse }: { items: HeadlineItem[]; seconds: number; reverse: boolean }) {
  // The row is rendered twice so a translate of exactly half the track loops seamlessly.
  const doubled = [...items, ...items];

  return (
    <div className="relative overflow-hidden border-b border-line py-3">
      <div
        className="lane-track"
        style={{ animationDuration: `${seconds}s`, animationDirection: reverse ? "reverse" : "normal" }}
      >
        {doubled.map((item, index) => (
          <Item key={`${item.id}-${index}`} item={item} />
        ))}
      </div>
    </div>
  );
}

export function HeadlineField({ items, loading }: { items: HeadlineItem[]; loading: boolean }) {
  const lanes = useMemo(() => toLanes(items, 4), [items]);

  if (loading) {
    return (
      <div className="border-y border-line py-10" role="status" aria-label="Loading headlines">
        <p className="px-5 font-mono text-[0.65rem] uppercase tracking-[0.2em] text-ink-3 sm:px-8">
          Opening the stream
        </p>
      </div>
    );
  }

  if (lanes.length === 0) {
    return (
      <div className="border-y border-line py-10">
        <p className="px-5 font-mono text-[0.65rem] uppercase tracking-[0.2em] text-ink-3 sm:px-8">
          Nothing collected yet on this topic
        </p>
      </div>
    );
  }

  return (
    <div className="border-t border-line">
      {/* The visible lanes are the live field. Screen readers get a plain list instead. */}
      <div aria-hidden="true">
        {lanes.map((lane, index) => (
          <Lane
            key={index}
            items={lane}
            seconds={LANE_SECONDS[index % LANE_SECONDS.length]}
            reverse={index % 2 === 1}
          />
        ))}
      </div>

      <ul className="sr-only">
        {items.map((item) => (
          <li key={item.id}>
            {STATE_LABEL[item.state]}: {item.headline}. Source {item.source}
            {item.age ? `, ${item.age}` : ""}.
          </li>
        ))}
      </ul>
    </div>
  );
}
