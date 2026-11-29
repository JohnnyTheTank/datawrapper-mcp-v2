/**
 * Administrative boundaries by name for locator maps. Datawrapper's editor finds them in its own
 * vector tiles (no API), so the shapes come from OpenStreetMap via Nominatim — the same OSM
 * relations the editor uses. Nominatim's usage policy: at most 1 request per second, an
 * identifying User-Agent, and caching of results.
 */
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

const cache = new TtlCache<Hit>(7 * 24 * 3600 * 1000, 300);
let last = 0;

async function politeFetch(fetchImpl: typeof fetch, url: string, signal?: AbortSignal): Promise<Response> {
  const wait = last + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now();
  return fetchImpl(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" }, signal });
}

async function lookup(b: Boundary, fetchImpl: typeof fetch, signal?: AbortSignal): Promise<Hit> {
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
  return cache.getOrSet(url, async () => {
    let res: Response;
    try {
      res = await politeFetch(fetchImpl, url, signal);
    } catch (e) {
      throw new BoundaryError(`Boundary "${b.name}": OpenStreetMap lookup failed (${(e as Error).message}).`);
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
  });
}

/**
 * Replace `boundary` markers by `area` markers with the region's outline. Other markers pass
 * through unchanged. Notes name the matched OSM object so the user can check it.
 */
export async function resolveBoundaries(
  markers: MarkerInput[],
  notes: string[],
  opts: { fetch?: typeof fetch; signal?: AbortSignal } = {},
): Promise<MarkerInput[]> {
  if (!markers.some((m) => m.type === "boundary")) return markers;
  const fetchImpl = opts.fetch ?? globalThis.fetch.bind(globalThis);
  const out: MarkerInput[] = [];
  for (const m of markers) {
    if (m.type !== "boundary") {
      out.push(m);
      continue;
    }
    const hit = await lookup(m, fetchImpl, opts.signal);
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
      tooltip: m.tooltip,
      show_on: m.show_on,
    };
    out.push(area);
    notes.push(
      `Boundary "${m.name}": ${hit.display_name} (OSM ${hit.osm_type} ${hit.osm_id}, © OpenStreetMap contributors).`,
    );
  }
  return out;
}
