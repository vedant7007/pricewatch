// JSON-file persistence for snapshots and run records, behind a repository interface.

import { promises as fs } from "node:fs";
import path from "node:path";
import { sources } from "@/config/sources";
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
}

const DATA_DIR = path.join(process.cwd(), "data");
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
    try {
      const raw = await fs.readFile(file, "utf8");
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      // Missing or corrupt file reads as empty, the next write recreates it.
      return [];
    }
  }

  /** Queues a read-modify-write so concurrent appends cannot clobber each other. */
  private append<T>(file: string, item: T): Promise<void> {
    const next = this.writeQueue.then(async () => {
      await fs.mkdir(DATA_DIR, { recursive: true });
      const existing = await this.readFile<T>(file);
      existing.push(item);
      await fs.writeFile(file, JSON.stringify(existing, null, 2), "utf8");
    });
    // Keep the chain alive even if one write rejects.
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
    return byCapturedAt(all.filter((s) => s.sourceId === sourceId));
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
    return byCapturedAt(all.filter((r) => r.sourceId === sourceId));
  }

  async getLatestRun(sourceId: string): Promise<RunRecord | null> {
    const list = await this.getRuns(sourceId);
    return list.length > 0 ? list[list.length - 1] : null;
  }
}

export const store: SnapshotStore = new JsonFileStore();
