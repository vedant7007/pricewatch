// Small display helpers shared by the dashboard components.

/** Turns an ISO timestamp into "2 min ago". Returns null for a missing timestamp. */
export function relativeTime(iso: string | null, now: number = Date.now()): string | null {
  if (iso === null) return null;
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return null;

  const seconds = Math.max(0, Math.round((now - then) / 1000));
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "1 day ago" : `${days} days ago`;
}

/** Full local timestamp, used as the title attribute next to every relative time. */
export function absoluteTime(iso: string | null): string {
  if (iso === null) return "Never";
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? "Unknown" : parsed.toLocaleString();
}

/** Short clock label for chart ticks. */
export function chartTick(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/** Parses the JSON encoded feature list a collector returns, tolerating a plain string. */
export function parseFeatures(raw: string | undefined): string[] {
  if (!raw || raw.trim() === "") return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.map((item) => String(item)).filter((item) => item.trim() !== "");
  } catch {
    // Not JSON, treat the whole string as one feature.
  }
  return [raw];
}

/** Picks the first field present on a row from a list of candidate names. */
export function fieldOf(row: Record<string, string>, candidates: string[]): string | undefined {
  for (const candidate of candidates) {
    const match = Object.keys(row).find((field) => field.toLowerCase() === candidate);
    if (match && row[match].trim() !== "") return row[match];
  }
  return undefined;
}

export const PLAN_FIELDS = ["plan_name", "planname", "plan", "name", "title", "tier"];

/** Candidate names for the field a row is labelled by in the change feed. */
export const LABEL_FIELDS = ["headline_title", "title", "headline", "plan_name", "name"];
export const PRICE_FIELDS = ["monthly_price", "price", "cost", "amount"];
export const PERIOD_FIELDS = ["billing_period", "period", "billing", "interval"];
export const FEATURE_FIELDS = ["features", "feature_list", "includes"];
