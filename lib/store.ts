// JSON-file persistence for snapshots and run records, behind a repository interface.

import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { sources } from "@/config/sources";
import { demoFixtureRuns, demoFixtureSnapshots } from "@/lib/demo-fixture";
import type { RunRecord, Snapshot, Source } from "@/lib/types";

/**
 * SnapshotStore is the swap point for persistence. Swapping JsonFileStore for a
 * SQLite or Postgres implementation means implementing this interface and changing
 * the `store` export below, no caller changes.
 */
export interface SnapshotStore {
  getSources(): Promise<Source[]>;
  saveSnapshot(snapshot: Snapshot): Promise<void>;
  getLatestSnapshot(sourceId: string): Promise<Snapshot | null>;
  getSnapshots(sourceId: string): Promise<Snapshot[]>;
  saveRun(run: RunRecord): Promise<void>;
  getLatestRun(sourceId: string): Promise<RunRecord | null>;
  getRuns(sourceId: string): Promise<RunRecord[]>;
  /** Removes every snapshot and run for one source. Used by the dev only demo scenario. */
  clearSource(sourceId: string): Promise<void>;
}

/**
 * Where snapshots live. On a serverless host the project directory is read only and only
 * the system temp directory accepts writes, so the location is resolved rather than fixed.
 * PRICEWATCH_DATA_DIR overrides both, which is also the hook for mounting a volume later.
 */
const DATA_DIR =
  process.env.PRICEWATCH_DATA_DIR ??
  (process.env.VERCEL ? path.join(os.tmpdir(), "pricewatch-data") : path.join(process.cwd(), "data"));
const SNAPSHOTS_FILE = path.join(DATA_DIR, "snapshots.json");
const RUNS_FILE = path.join(DATA_DIR, "runs.json");

/** Oldest first, so "latest" is always the last element. */
function byCapturedAt<T extends { capturedAt: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
}

export class JsonFileStore implements SnapshotStore {
  // ponytail: a single in-process promise chain serializes every write. Good enough
  // for one dev server, swap for per-file locks or a real database under real load.
  private writeQueue: Promise<unknown> = Promise.resolve();

  private async readFile<T>(file: string): Promise<T[]> {
    let raw: string;
    try {
      raw = await fs.readFile(file, "utf8");
    } catch (readError) {
      // A file that does not exist yet is simply an empty history, the next write creates it.
      if ((readError as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw readError;
    }

    // Tolerate a UTF-8 byte order mark, which some Windows editors and shells prepend.
    const text = raw.replace(/^﻿/, "").trim();
    if (text === "") return [];

    try {
      const parsed: unknown = JSON.parse(text);
      if (!Array.isArray(parsed)) throw new Error("expected a JSON array");
      return parsed as T[];
    } catch (parseError) {
      // Deliberately loud. Treating a corrupt file as empty would let the next append
      // overwrite it and silently destroy the whole history.
      const detail = parseError instanceof Error ? parseError.message : String(parseError);
      throw new Error(`${file} is not valid JSON (${detail}). Fix or delete the file, its history is still on disk.`);
    }
  }

  /** Queues a read-modify-write so concurrent appends cannot clobber each other. */
  private append<T>(file: string, item: T): Promise<void> {
    const next = this.writeQueue.then(async () => {
      await fs.mkdir(DATA_DIR, { recursive: true });
      const existing = await this.readFile<T>(file);
      existing.push(item);
      // Write then rename, so a crash mid write cannot leave a truncated history file.
      const temp = `${file}.tmp`;
      await fs.writeFile(temp, JSON.stringify(existing, null, 2), "utf8");
      await fs.rename(temp, file);
    });
    // Keep the chain alive even if one write rejects.
    this.writeQueue = next.catch(() => undefined);
    return next;
  }

  /** Queues a read-transform-write, sharing the same serialization as append. */
  private rewrite<T>(file: string, transform: (rows: T[]) => T[]): Promise<void> {
    const next = this.writeQueue.then(async () => {
      await fs.mkdir(DATA_DIR, { recursive: true });
      const existing = await this.readFile<T>(file);
      const temp = `${file}.tmp`;
      await fs.writeFile(temp, JSON.stringify(transform(existing), null, 2), "utf8");
      await fs.rename(temp, file);
    });
    this.writeQueue = next.catch(() => undefined);
    return next;
  }

  async getSources(): Promise<Source[]> {
    return sources;
  }

  async saveSnapshot(snapshot: Snapshot): Promise<void> {
    await this.append(SNAPSHOTS_FILE, snapshot);
  }

  async getSnapshots(sourceId: string): Promise<Snapshot[]> {
    const all = await this.readFile<Snapshot>(SNAPSHOTS_FILE);
    const own = byCapturedAt(all.filter((s) => s.sourceId === sourceId));
    // Real data always wins. The fixture only answers when this source has nothing stored,
    // which on a serverless host is every cold instance. It is read only, nothing is written.
    return own.length > 0 ? own : demoFixtureSnapshots(sourceId);
  }

  async getLatestSnapshot(sourceId: string): Promise<Snapshot | null> {
    const list = await this.getSnapshots(sourceId);
    return list.length > 0 ? list[list.length - 1] : null;
  }

  async saveRun(run: RunRecord): Promise<void> {
    await this.append(RUNS_FILE, run);
  }

  async getRuns(sourceId: string): Promise<RunRecord[]> {
    const all = await this.readFile<RunRecord>(RUNS_FILE);
    const own = byCapturedAt(all.filter((r) => r.sourceId === sourceId));
    return own.length > 0 ? own : demoFixtureRuns(sourceId);
  }

  async getLatestRun(sourceId: string): Promise<RunRecord | null> {
    const list = await this.getRuns(sourceId);
    return list.length > 0 ? list[list.length - 1] : null;
  }

  async clearSource(sourceId: string): Promise<void> {
    await this.rewrite<Snapshot>(SNAPSHOTS_FILE, (rows) => rows.filter((row) => row.sourceId !== sourceId));
    await this.rewrite<RunRecord>(RUNS_FILE, (rows) => rows.filter((row) => row.sourceId !== sourceId));
  }
}

export const store: SnapshotStore = new JsonFileStore();
