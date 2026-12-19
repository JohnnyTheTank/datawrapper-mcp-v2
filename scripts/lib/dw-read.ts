/**
 * Read-only helpers for the research scripts (River scan, River benchmark, blog ledger, catalog
 * harvest). Everything here sends GET requests only: no quota is used.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The Datawrapper token from the environment or `.env`. Never print it. */
export function token(): string {
  const t =
    process.env.DATAWRAPPER_API_KEY ??
    (existsSync(".env")
      ? readFileSync(".env", "utf8")
          .match(/^DATAWRAPPER_API_KEY=(.+)$/m)?.[1]
          ?.trim()
      : undefined);
  if (!t) throw new Error("DATAWRAPPER_API_KEY is required (env or .env)");
  return t;
}

export const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

export interface Response {
  status: number;
  text?: string;
}

/** Network errors (0), rate limits and server errors: worth another try later. */
export const transient = (status: number) => status === 0 || status === 429 || status >= 500;

/**
 * GET with up to five tries on network errors, 429 and 5xx (exponential backoff, `Retry-After`
 * honoured up to 30 s). `text` is set for 2xx only.
 */
export async function fetchText(url: string, headers: Record<string, string> = {}): Promise<Response> {
  let status = 0;
  for (let attempt = 0; attempt < 5; attempt++) {
    let wait = 1500 * 2 ** attempt;
    try {
      const res = await fetch(url, { headers });
      status = res.status;
      if (res.ok) return { status, text: await res.text() };
      if (!transient(res.status)) return { status };
      const after = Number(res.headers.get("retry-after"));
      if (after > 0) wait = Math.min(after * 1000, 30_000);
    } catch {
      status = 0; // network error: retry
    }
    if (attempt < 4) await sleep(wait);
  }
  return { status };
}

/** Like `fetchText`, but only the body (undefined when the request failed). */
export async function get(url: string, headers: Record<string, string> = {}): Promise<string | undefined> {
  return (await fetchText(url, headers)).text;
}

/** Runs `work` over `items` with at most `size` calls at a time. */
export async function pool<T>(items: T[], size: number, work: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) await work(items[next++]!);
    }),
  );
}

/**
 * Reads `path` if it exists, otherwise loads and stores it (nothing is stored on failure). The file
 * is written next to its place and then renamed, so a full disk or a crash leaves no cut-off file.
 */
export async function cached(
  path: string,
  load: () => Promise<string | undefined>,
): Promise<string | undefined> {
  if (existsSync(path)) return readFileSync(path, "utf8");
  const text = await load();
  if (text !== undefined) {
    mkdirSync(dirname(path), { recursive: true });
    const tmp = `${path}.${process.pid}.tmp`;
    try {
      writeFileSync(tmp, text);
      renameSync(tmp, path);
    } catch (e) {
      rmSync(tmp, { force: true });
      throw e;
    }
  }
  return text;
}

export interface RiverItem {
  id: string;
  firstPublishedAt?: string;
  lastUpdatedAt?: string;
}

/** One page of the River (public, forkable charts, newest first). */
export async function riverPage(
  t: string,
  offset: number,
  limit = 100,
): Promise<{ list: RiverItem[]; total: number }> {
  const res = await fetch(`https://api.datawrapper.de/v3/river?limit=${limit}&offset=${offset}`, {
    headers: auth(t),
  });
  if (!res.ok) throw new Error(`river ${res.status}`);
  return (await res.json()) as { list: RiverItem[]; total: number };
}

/** Fields of the embed document's `chart` that `GET /v3/charts/{id}` returns as well. */
const API_CHART_FIELDS = [
  "id",
  "publicId",
  "type",
  "title",
  "metadata",
  "externalData",
  "publicUrl",
  "publishedAt",
  "theme",
  "language",
  "basedOnByline",
];

/**
 * The chart as `GET /v3/charts/{id}` would give it, taken from the published embed page. Since
 * December 2026 the API answers 404 for other users' charts (API-007); the embed page still carries
 * the published state. Its `publicUrl` has the version path, where `dataset.csv`/`.json` are public.
 */
export function chartFromEmbed(doc: unknown): Record<string, unknown> | undefined {
  const c = (doc as { chart?: unknown } | undefined)?.chart;
  if (!c || typeof c !== "object") return undefined;
  const chart = c as Record<string, unknown>;
  return Object.fromEntries(API_CHART_FIELDS.filter((k) => k in chart).map((k) => [k, chart[k]]));
}

/** The chart document the published embed page carries (chart, visualization, theme, …). */
export async function fetchEmbedJson(id: string): Promise<any | undefined> {
  let url = `https://datawrapper.dwcdn.net/${id}/`;
  for (let hop = 0; hop < 3; hop++) {
    const res = await fetch(url);
    if (!res.ok) return undefined;
    const html = await res.text();
    const redirect = html.match(/url=(https:\/\/datawrapper\.dwcdn\.net\/[A-Za-z0-9]{5}\/\d+\/)/);
    if (redirect && html.length < 2000) {
      url = redirect[1]!;
      continue;
    }
    const m = html.match(/JSON\.parse\("((?:[^"\\]|\\.)*)"\)/);
    if (!m) return undefined;
    try {
      return JSON.parse(JSON.parse(`"${m[1]}"`));
    } catch {
      return undefined;
    }
  }
  return undefined;
}
