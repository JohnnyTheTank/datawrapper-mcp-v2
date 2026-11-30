/**
 * Where the usage statistics keep their state (see stats.ts): small JSON objects under string keys.
 *
 * - `MemoryStore`: lives in the process (default). On shutdown the process hands its objects to
 *   its successor (stats.ts, `handOver`), so a deploy keeps them.
 * - `DirStore`: files in a local directory (a mounted volume); shared by all processes.
 *
 * Keys use `/` as separator and only `[A-Za-z0-9._/-]`.
 */
import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, sep } from "node:path";

export interface StatsStore {
  /** Short label for log lines. */
  readonly label: string;
  /** Whether objects outlive this process (then the counts of all instances can be merged). */
  readonly durable: boolean;
  get(key: string): Promise<string | undefined>;
  put(key: string, body: string): Promise<void>;
  /** All keys that start with `prefix`, sorted. */
  list(prefix: string): Promise<string[]>;
  /** Deleting a missing key is not an error. */
  delete(key: string): Promise<void>;
}

const KEY = /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/;
function check(key: string) {
  if (!KEY.test(key) || key.split("/").some((p) => p === "." || p === ".."))
    throw new Error(`invalid stats key: ${key}`);
}

export class MemoryStore implements StatsStore {
  readonly label: string = "memory";
  readonly durable: boolean = false;
  readonly objects = new Map<string, string>();
  async get(key: string) {
    return this.objects.get(key);
  }
  async put(key: string, body: string) {
    check(key);
    this.objects.set(key, body);
  }
  async list(prefix: string) {
    return [...this.objects.keys()].filter((k) => k.startsWith(prefix)).sort();
  }
  async delete(key: string) {
    this.objects.delete(key);
  }
}

export class DirStore implements StatsStore {
  readonly label: string;
  readonly durable = true;
  constructor(private readonly root: string) {
    this.label = `directory ${root}`;
  }
  private path(key: string) {
    check(key);
    return join(this.root, ...key.split("/"));
  }
  async get(key: string) {
    try {
      return await readFile(this.path(key), "utf8");
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return undefined;
      throw e;
    }
  }
  async put(key: string, body: string) {
    const file = this.path(key);
    await mkdir(dirname(file), { recursive: true });
    // Write next to the target and rename, so a crash never leaves half a file.
    const tmp = `${file}.${process.pid}.tmp`;
    await writeFile(tmp, body);
    await rename(tmp, file);
  }
  async list(prefix: string) {
    let names: string[];
    try {
      names = await readdir(this.root, { recursive: true });
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw e;
    }
    return names
      .map((n) => n.split(sep).join("/"))
      .filter((k) => k.startsWith(prefix) && k.endsWith(".json"))
      .sort();
  }
  async delete(key: string) {
    await rm(this.path(key), { force: true });
  }
}

/**
 * Picks the store from the environment: `STATS_DIR` is a local directory, a pre-2.5 `STATS_FILE`
 * keeps working as `<STATS_FILE>.d`, otherwise memory.
 */
export function statsStoreFromEnv(env: NodeJS.ProcessEnv): StatsStore {
  if (env.STATS_DIR) return new DirStore(env.STATS_DIR);
  if (env.STATS_FILE) return new DirStore(`${env.STATS_FILE}.d`);
  return new MemoryStore();
}
