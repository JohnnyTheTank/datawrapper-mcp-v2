/**
 * Administrative boundaries by name for locator maps. Datawrapper's editor finds them in its own
 * vector tiles (no API), so the shapes come from OpenStreetMap via Nominatim — the same OSM
 * relations the editor uses. Nominatim's usage policy: at most 1 request per second, an
 * identifying User-Agent, and caching of results.
 */
import type { FetchLike } from "../dw/client.js";
import { sleep, withTimeout } from "../lib/abort.js";
import { TtlCache } from "../lib/cache.js";
import type { MarkerInput } from "./markers.js";

export const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const USER_AGENT = "datawrapper-mcp (+https://github.com/JohnnyTheTank/datawrapper-mcp-v2)";
const DETAIL = { low: 0.02, medium: 0.005, high: 0.001 } as const;

type Boundary = Extract<MarkerInput, { type: "boundary" }>;
type Area = Extract<MarkerInput, { type: "area" }>;

interface Hit {
  osm_type?: string;
  osm_id?: number;
  category?: string;
  type?: string;
  display_name?: string;
  geojson?: { type: string; coordinates: unknown };
}

export class BoundaryError extends Error {}

/** Lookups run one per 1.1 s for the whole server, so one call may ask for this many at most. */
export const MAX_BOUNDARIES = 30;

const cache = new TtlCache<Hit>(7 * 24 * 3600 * 1000, 300);
export const NOMINATIM_TIMEOUT_MS = 20_000;

/**
 * Spaces request starts at least `gapMs` apart across all concurrent callers of the process
 * (the hosted server shares one gate between users). Slots are handed out synchronously, so two
 * callers can never take the same one; a caller that gives up while waiting returns its slot
 * if nobody queued behind it.
 */
export function createRateGate(gapMs: number, maxWaitMs = Number.POSITIVE_INFINITY) {
  let next = 0;
  return async (signal?: AbortSignal): Promise<void> => {
    signal?.throwIfAborted();
    const at = Math.max(Date.now(), next);
    // Too many callers queued already: say so now instead of holding the request open.
    if (at - Date.now() > maxWaitMs)
      throw new BoundaryError(
        "OpenStreetMap lookups are queued up right now (one per second for the whole server). Try again in a minute.",
      );
    next = at + gapMs;
    try {
      await sleep(at - Date.now(), signal);
    } catch (e) {
      if (next === at + gapMs) next = at;
      throw e;
    }
  };
}

const nominatimGate = createRateGate(1100, 90_000);

async function politeFetch(
  fetchImpl: FetchLike,
  url: string,
  signal: AbortSignal | undefined,
  timeoutMs: number,
): Promise<Response> {
  await nominatimGate(signal);
  const limit = withTimeout(signal, timeoutMs);
  try {
    return await fetchImpl(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: limit.signal,
    });
  } catch (e) {
    if (limit.timedOut()) throw new Error(`no answer within ${Math.round(timeoutMs / 1000)} seconds`);
    throw e;
  }
}

async function lookup(
  b: Boundary,
  fetchImpl: FetchLike,
  signal: AbortSignal | undefined,
  timeoutMs: number,
): Promise<Hit> {
  const params = new URLSearchParams({
    q: b.name,
    format: "jsonv2",
    polygon_geojson: "1",
    polygon_threshold: String(DETAIL[b.detail ?? "medium"]),
    limit: "5",
    "accept-language": "en",
  });
  if (b.country) params.set("countrycodes", b.country.toLowerCase());
  const url = `${NOMINATIM_URL}?${params}`;
  return cache.getOrSet(
    url,
    async (loadSignal) => {
      let res: Response;
      try {
        res = await politeFetch(fetchImpl, url, loadSignal, timeoutMs);
      } catch (e) {
        if (loadSignal.aborted) throw e;
        throw new BoundaryError(
          `Boundary "${b.name}": OpenStreetMap lookup failed (${(e as Error).message}).`,
        );
      }
      if (!res.ok)
        throw new BoundaryError(`Boundary "${b.name}": OpenStreetMap lookup answered ${res.status}.`);
      const hits = (await res.json()) as Hit[];
      const polys = hits.filter((h) => h.geojson && /Polygon$/.test(h.geojson.type));
      // Prefer administrative boundaries (relations) over parks, buildings or places of the same name.
      const best = polys.find((h) => h.category === "boundary") ?? polys[0];
      if (!best)
        throw new BoundaryError(
          hits.length
            ? `Boundary "${b.name}": OpenStreetMap only has a point for "${hits[0]!.display_name}". Use a point marker, or a more specific name (e.g. "Bavaria, Germany").`
            : `Boundary "${b.name}" not found on OpenStreetMap. Try the English or local name, add the country ("Kent, United Kingdom") or set country.`,
        );
      return best;
    },
    signal,
  );
}

/**
 * Replace `boundary` markers by `area` markers with the region's outline. Other markers pass
 * through unchanged. Notes name the matched OSM object so the user can check it.
 */
export async function resolveBoundaries(
  markers: MarkerInput[],
  notes: string[],
  opts: { fetch?: FetchLike; signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<MarkerInput[]> {
  const wanted = markers.filter((m) => m.type === "boundary").length;
  if (!wanted) return markers;
  if (wanted > MAX_BOUNDARIES)
    throw new BoundaryError(
      `${wanted} boundary markers: at most ${MAX_BOUNDARIES} per call (each is looked up on OpenStreetMap). Pass the other outlines as area markers with coordinates or as GeoJSON.`,
    );
  const fetchImpl = opts.fetch ?? globalThis.fetch.bind(globalThis);
  const timeoutMs = opts.timeoutMs ?? NOMINATIM_TIMEOUT_MS;
  const out: MarkerInput[] = [];
  for (const m of markers) {
    if (m.type !== "boundary") {
      out.push(m);
      continue;
    }
    const hit = await lookup(m, fetchImpl, opts.signal, timeoutMs);
    const g = hit.geojson!;
    const area: Area = {
      type: "area",
      title: m.title ?? m.name,
      coordinates: g.coordinates as Area["coordinates"],
      fill: m.fill,
      opacity: m.opacity,
      outline_only: m.outline_only,
      stroke: m.stroke,
      stroke_width: m.stroke_width,
      dashed: m.dashed,
      pattern: m.pattern,
      pattern_width: m.pattern_width,
      pattern_gap: m.pattern_gap,
      tooltip: m.tooltip,
      show_on: m.show_on,
      group: m.group,
    };
    out.push(area);
    notes.push(
      `Boundary "${m.name}": ${hit.display_name} (OSM ${hit.osm_type} ${hit.osm_id}, © OpenStreetMap contributors).`,
    );
  }
  return out;
}
