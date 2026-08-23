// Invokes Bright Data Scraper Studio collectors through the Bright Data CLI and parses their JSON output.

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { canonicalizeHeadlineFields, headlineKey } from "@/lib/headline";
import { err, ok, type Result, type ScrapeRow } from "@/lib/types";

const DEFAULT_TIMEOUT_MS = 120_000;

/** Fields a collector might use as the natural identity of a row, in preference order. */
const KEY_FIELDS = ["key", "plan", "planname", "plan_name", "name", "title", "tier", "product", "sku", "id"];

/**
 * Identity builders tried before KEY_FIELDS, for row shapes whose natural key is not a
 * single named field. A news headline is keyed by its article url, because titles repeat
 * across outlets and get lightly reworded between runs.
 */
const KEY_BUILDERS = [headlineKey];

/**
 * Rewrites a raw collector row onto a domain's canonical field names before it is stored.
 * Each returns null for shapes it does not recognise, so unknown output passes through as is.
 */
const FIELD_CANONICALIZERS = [canonicalizeHeadlineFields];

/**
 * Arrays under these keys are treated as the row set when the collector wraps results in an
 * envelope. The RSS names (item, items, entries, entry) are here because a feed collector
 * returns its stories under the feed's own element name rather than a generic "data" key.
 */
const ENVELOPE_FIELDS = [
  "data",
  "results",
  "rows",
  "items",
  "item",
  "entries",
  "entry",
  "articles",
  "records",
  "output",
];

/** Deepest envelope nesting we will unwrap before giving up, a guard against pathological payloads. */
const MAX_UNWRAP_DEPTH = 5;

export interface RunCollectorOptions {
  /** Milliseconds before the child process is killed and an error Result is returned. */
  timeoutMs?: number;
}

interface SpawnOutcome {
  code: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  spawnError?: string;
}

/**
 * Resolves the CLI launcher.
 *
 * On Windows "npx" is npx.cmd, and since the CVE-2024-27980 fix Node refuses to spawn a
 * .cmd file without a shell (it fails with EINVAL). The safest route is therefore to skip
 * the shim entirely and run npx-cli.js with the current node binary: no shell means the
 * argument array is passed through verbatim, so a URL with "&" or "?" cannot be mangled.
 * Only when that script is missing do we fall back to a shell, where arguments are quoted
 * defensively.
 */
function resolveNpx(): { command: string; prefixArgs: string[]; useShell: boolean } {
  if (process.platform !== "win32") return { command: "npx", prefixArgs: [], useShell: false };

  const npxCli = path.join(path.dirname(process.execPath), "node_modules", "npm", "bin", "npx-cli.js");
  if (existsSync(npxCli)) return { command: process.execPath, prefixArgs: [npxCli], useShell: false };

  return { command: "npx.cmd", prefixArgs: [], useShell: true };
}

/** Wraps an argument in double quotes for cmd.exe so "&", "|" and spaces are not interpreted. */
function quoteForShell(arg: string): string {
  return `"${arg.replace(/"/g, '\\"')}"`;
}

/**
 * Kills the whole process tree. On Windows killing the npx wrapper leaves the real node
 * child running, so we shell out to taskkill with /T to take the descendants with it.
 */
function killTree(pid: number): void {
  if (process.platform === "win32") {
    const killer = spawn("taskkill", ["/pid", String(pid), "/T", "/F"], { stdio: "ignore", windowsHide: true });
    killer.on("error", () => undefined);
    return;
  }
  try {
    process.kill(-pid, "SIGKILL");
  } catch {
    try {
      process.kill(pid, "SIGKILL");
    } catch {
      // Process already gone, nothing to clean up.
    }
  }
}

function runProcess(args: string[], timeoutMs: number): Promise<SpawnOutcome> {
  return new Promise((resolve) => {
    const { command, prefixArgs, useShell } = resolveNpx();
    const finalArgs = useShell
      ? [...prefixArgs, ...args].map(quoteForShell)
      : [...prefixArgs, ...args];

    // The CLI inherits the session created by "bdata login". BRIGHTDATA_API_TOKEN is
    // forwarded only when it is actually set, it is not required.
    const env = { ...process.env };
    if (!process.env.BRIGHTDATA_API_TOKEN) delete env.BRIGHTDATA_API_TOKEN;

    let child;
    try {
      child = spawn(command, finalArgs, {
        shell: useShell,
        env,
        windowsHide: true,
        detached: process.platform !== "win32",
      });
    } catch (spawnError) {
      resolve({
        code: null,
        stdout: "",
        stderr: "",
        timedOut: false,
        spawnError: spawnError instanceof Error ? spawnError.message : String(spawnError),
      });
      return;
    }

    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;

    const finish = (outcome: SpawnOutcome) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(outcome);
    };

    const timer = setTimeout(() => {
      timedOut = true;
      if (child.pid !== undefined) killTree(child.pid);
      // Resolve even if the kill does not produce a "close" event, so callers never hang.
      finish({ code: null, stdout, stderr, timedOut: true });
    }, timeoutMs);

    child.stdout?.setEncoding("utf8");
    child.stderr?.setEncoding("utf8");
    child.stdout?.on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr?.on("data", (chunk: string) => {
      stderr += chunk;
    });

    child.on("error", (processError) => {
      finish({ code: null, stdout, stderr, timedOut, spawnError: processError.message });
    });
    child.on("close", (code) => {
      finish({ code, stdout, stderr, timedOut });
    });
  });
}

/**
 * Finds the first balanced JSON document in text that may also contain progress lines
 * such as "Triggering AI generation" or percentage counters, before, after, or between
 * the JSON. Returns undefined rather than guessing when nothing parses.
 */
export function extractJsonDocument(raw: string): unknown {
  // ponytail: linear scan over at most MAX_CANDIDATES opening brackets. Enough for CLI
  // output, swap for a streaming JSON tokenizer if output ever gets huge.
  const MAX_CANDIDATES = 64;
  let checked = 0;

  for (let start = 0; start < raw.length && checked < MAX_CANDIDATES; start += 1) {
    const opener = raw[start];
    if (opener !== "{" && opener !== "[") continue;
    checked += 1;

    const closer = opener === "{" ? "}" : "]";
    let depth = 0;
    let inString = false;
    let escaped = false;

    for (let i = start; i < raw.length; i += 1) {
      const char = raw[i];

      if (inString) {
        if (escaped) escaped = false;
        else if (char === "\\") escaped = true;
        else if (char === '"') inString = false;
        continue;
      }

      if (char === '"') inString = true;
      else if (char === opener) depth += 1;
      else if (char === closer) {
        depth -= 1;
        if (depth === 0) {
          try {
            return JSON.parse(raw.slice(start, i + 1));
          } catch {
            break; // Not a valid document from this opener, try the next one.
          }
        }
      }
    }
  }

  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Some collectors return money as a structured object rather than a string, for example
 * { value: 20, currency: "USD", symbol: "$" }. Rendering that raw would put JSON in the
 * price column, so it is flattened to a readable "$20" while staying a plain string.
 */
function formatMoney(value: Record<string, unknown>): string | null {
  if (typeof value.value !== "number") return null;
  const symbol = typeof value.symbol === "string" ? value.symbol : "";
  const currency = typeof value.currency === "string" ? value.currency : "";
  if (symbol !== "") return `${symbol}${value.value}`;
  return currency !== "" ? `${value.value} ${currency}` : String(value.value);
}

function toFieldValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (isRecord(value)) {
    const money = formatMoney(value);
    if (money !== null) return money;
  }
  return JSON.stringify(value);
}

/** True when a row carries no information at all, which collectors sometimes emit as padding. */
function isEmptyRow(row: ScrapeRow): boolean {
  return Object.entries(row).every(([field, value]) => field === "key" || value === "" || value === "[]" || value === "{}");
}

/** Picks a stable identity for a row. Rows with no usable identity get an empty key and are flagged downstream. */
function deriveKey(record: Record<string, string>): string {
  for (const build of KEY_BUILDERS) {
    const built = build(record);
    if (built.trim() !== "") return built.trim();
  }

  for (const candidate of KEY_FIELDS) {
    const match = Object.keys(record).find((field) => field.toLowerCase().replace(/\s+/g, "_") === candidate);
    if (match && record[match].trim() !== "") return record[match].trim();
  }
  return "";
}

function toRow(value: unknown): ScrapeRow | null {
  if (!isRecord(value)) return null;
  const fields: Record<string, string> = {};
  for (const [field, fieldValue] of Object.entries(value)) {
    if (field === "key") continue; // Reserved, set from deriveKey below.
    fields[field] = toFieldValue(fieldValue);
  }
  let canonical: Record<string, string> = fields;
  for (const rewrite of FIELD_CANONICALIZERS) {
    const rewritten = rewrite(fields);
    if (rewritten) {
      canonical = rewritten;
      break;
    }
  }

  const rawKey = typeof value.key === "string" ? value.key.trim() : "";
  const row: ScrapeRow = { ...canonical, key: rawKey !== "" ? rawKey : deriveKey(canonical) };
  // Padding rows carry no signal, dropping them here keeps rowCount and the keyless row
  // warning honest. A keyless row that does have content is still kept and flagged.
  return isEmptyRow(row) ? null : row;
}

/**
 * Finds the row array inside a wrapper record. Collectors commonly return one record per
 * page whose real rows sit under a domain named field ("plans", "tiers", "products"), so
 * after checking the generic envelope names we accept a single array-of-records field
 * whatever it is called.
 *
 * ponytail: this is a heuristic. A genuine one row result that itself contains exactly one
 * nested array of records would be unwrapped by mistake. Add an explicit rowsPath to Source
 * if a collector ever hits that case.
 */
function unwrapRowArray(record: Record<string, unknown>): unknown[] | null {
  for (const field of ENVELOPE_FIELDS) {
    const nested = record[field];
    if (Array.isArray(nested)) return nested;
  }

  const recordArrays = Object.values(record).filter(
    (value): value is unknown[] => Array.isArray(value) && value.length > 0 && value.every(isRecord),
  );
  return recordArrays.length === 1 ? recordArrays[0] : null;
}

/** Normalizes whatever shape the collector returned into a flat ScrapeRow list. */
export function toRows(parsed: unknown, depth = 0): ScrapeRow[] | null {
  if (Array.isArray(parsed)) {
    // A one element array is usually a page wrapper, not a one row result set.
    if (parsed.length === 1 && isRecord(parsed[0]) && depth < MAX_UNWRAP_DEPTH) {
      const nested = unwrapRowArray(parsed[0]);
      if (nested) return toRows(nested, depth + 1);
    }
    return parsed.map(toRow).filter((row): row is ScrapeRow => row !== null);
  }

  if (isRecord(parsed)) {
    const nested = depth < MAX_UNWRAP_DEPTH ? unwrapRowArray(parsed) : null;
    if (nested) return toRows(nested, depth + 1);
    const single = toRow(parsed);
    return single ? [single] : null;
  }

  return null;
}

function snippet(text: string, limit = 300): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  return collapsed.length > limit ? `${collapsed.slice(0, limit)}...` : collapsed;
}

/** Detects auth failures in CLI output so the user gets an actionable message instead of a raw dump. */
function looksLikeAuthFailure(output: string): boolean {
  return /\b(401|403|unauthori[sz]ed|unauthenticated|not logged in|invalid (api )?token|missing (api )?token|authentication failed|please log ?in)\b/i.test(
    output,
  );
}

const SERVERLESS_HINT =
  "Live collection shells out to the Bright Data CLI, which is not available in this serverless deployment. " +
  "Run PriceWatch locally to collect live, or use the demo controls to walk through the reliability story.";

const AUTH_HINT =
  'Bright Data CLI is not authenticated. Run "npx -p @brightdata/cli bdata login" or set BRIGHTDATA_API_TOKEN in .env.local.';

/**
 * Scraper Studio integration point. PriceWatch writes no scraping logic of its own:
 * every field, selector and self-healing retry lives in the Bright Data Scraper Studio
 * collector identified by collectorId. This function only invokes that collector through
 * the Bright Data CLI and normalizes its JSON output.
 */
export async function runCollector(
  collectorId: string,
  url: string,
  options: RunCollectorOptions = {},
): Promise<Result<ScrapeRow[]>> {
  // A serverless host has no Bright Data CLI and no way to install one at request time.
  // Say so plainly rather than letting the spawn fail with an opaque ENOENT, and point at
  // the demo controls, which do work there.
  if (process.env.VERCEL) return err(SERVERLESS_HINT);

  if (collectorId.trim() === "") return err("No collectorId configured for this source, set it in .env.local.");
  if (url.trim() === "") return err("No url configured for this source, set it in .env.local.");

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  // Arguments stay in an array so a URL with a query string and "&" is never re-parsed by a shell.
  // --sync is deliberate. The async trigger rejects a collector whose linked output schema
  // does not match its fields with a 422 output_schema_incompatible, and the CLI exposes no
  // override for that. Sync mode runs the same collector without that check. It is single
  // url and server capped at 25 to 50 seconds, which is well within what one feed needs.
  const args = ["-p", "@brightdata/cli", "bdata", "scraper", "run", collectorId, url, "--sync", "--pretty"];

  const outcome = await runProcess(args, timeoutMs);
  const combined = `${outcome.stdout}\n${outcome.stderr}`;

  if (outcome.spawnError) {
    return err(`Could not start the Bright Data CLI: ${outcome.spawnError}`);
  }
  if (outcome.timedOut) {
    return err(`Collector ${collectorId} timed out after ${timeoutMs} ms and was terminated.`);
  }
  if (looksLikeAuthFailure(combined)) {
    return err(`${AUTH_HINT} CLI output: ${snippet(combined)}`);
  }
  if (outcome.code !== 0) {
    const detail = snippet(outcome.stderr) || snippet(outcome.stdout) || "no output";
    return err(`Bright Data CLI exited with code ${outcome.code}: ${detail}`);
  }
  if (outcome.stdout.trim() === "") {
    const detail = snippet(outcome.stderr);
    return err(`Bright Data CLI produced no stdout.${detail ? ` stderr: ${detail}` : ""}`);
  }

  // stdout can interleave progress lines with the payload, so we never assume it is all JSON.
  const parsed = extractJsonDocument(outcome.stdout);
  if (parsed === undefined) {
    return err(`Could not parse JSON from Bright Data CLI output. Raw output: ${snippet(outcome.stdout)}`);
  }

  const rows = toRows(parsed);
  if (rows === null) {
    return err(`Bright Data CLI returned JSON that is not a row set. Raw output: ${snippet(outcome.stdout)}`);
  }

  return ok(rows);
}
