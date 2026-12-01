/**
 * Custom basemaps for choropleth maps: validate a TopoJSON upload, read its region keys and fix
 * ring orientation. Datawrapper renders with d3-geo (spherical), where an outer ring that runs
 * counter-clockwise means "everything except this area" — the map turns into a filled globe.
 */

type Pos = [number, number];
type Geometry = {
  type: string;
  arcs?: unknown;
  properties?: Record<string, unknown>;
  geometries?: Geometry[];
};
export interface Topology {
  type: "Topology";
  arcs: Pos[][];
  transform?: { scale: Pos; translate: Pos };
  objects: Record<string, Geometry>;
}

/** Datawrapper accepts uploaded basemaps below 2 MB; below 500 KB is recommended. */
export const MAX_TOPOJSON_BYTES = 2_000_000;
export const RECOMMENDED_TOPOJSON_BYTES = 500_000;

/**
 * Most points all rings together may have once their arc references are resolved. A ring can name
 * the same arc any number of times, so a small file could otherwise expand without bound; a real
 * 2 MB basemap stays far below this.
 */
export const MAX_RING_POINTS = 1_000_000;

export class TopoJsonError extends Error {}

const tooLarge = (bytes: number) =>
  new TopoJsonError(
    `The TopoJSON is ${(bytes / 1e6).toFixed(1)} MB; Datawrapper accepts at most 2 MB. Simplify it, e.g. with mapshaper (-simplify 5% keep-shapes).`,
  );

function decodeArcs(t: Topology): Pos[][] {
  if (!t.transform) return t.arcs;
  const [sx, sy] = t.transform.scale;
  const [tx, ty] = t.transform.translate;
  return t.arcs.map((arc) => {
    let x = 0;
    let y = 0;
    return arc.map(([dx, dy]) => {
      x += dx;
      y += dy;
      return [x * sx + tx, y * sy + ty] as Pos;
    });
  });
}

/** Points still allowed for the rings of one topology (counts down). */
type Budget = { points: number };

function ringCoords(ring: number[], arcs: Pos[][], budget: Budget): Pos[] {
  const out: Pos[] = [];
  for (const i of ring) {
    const arc = i >= 0 ? arcs[i] : arcs[~i];
    if (!arc) throw new TopoJsonError(`Arc index ${i} does not exist.`);
    budget.points -= arc.length;
    if (budget.points < 0)
      throw new TopoJsonError(
        `The TopoJSON's rings have more than ${MAX_RING_POINTS.toLocaleString("en-US")} points in total (rings that repeat the same arcs?). Simplify it, e.g. with mapshaper.`,
      );
    const skip = out.length ? 1 : 0;
    if (i >= 0) for (let k = skip; k < arc.length; k++) out.push(arc[k]!);
    else for (let k = arc.length - 1 - skip; k >= 0; k--) out.push(arc[k]!);
  }
  return out;
}

/**
 * Spherical area (steradians) of a ring as d3-geo computes it (geoArea's ring sum). A ring wound
 * the d3 way encloses the small side (< 2π); wound the other way it encloses the rest of the globe.
 * Works across the antimeridian, unlike a planar shoelace test.
 */
function sphericalRingArea(ring: Pos[]): number {
  const rad = Math.PI / 180;
  let sum = 0;
  let [l0, p0] = ring[0]!;
  l0 *= rad;
  const phi0 = (p0 * rad) / 2 + Math.PI / 4;
  let cos0 = Math.cos(phi0);
  let sin0 = Math.sin(phi0);
  for (const [lon, lat] of [...ring.slice(1), ring[0]!]) {
    const l = lon * rad;
    const phi = (lat * rad) / 2 + Math.PI / 4;
    const dl = l - l0;
    const sd = dl >= 0 ? 1 : -1;
    const ad = sd * dl;
    const cos = Math.cos(phi);
    const sin = Math.sin(phi);
    const k = sin0 * sin;
    sum += Math.atan2(k * sd * Math.sin(ad), cos0 * cos + k * Math.cos(ad));
    l0 = l;
    cos0 = cos;
    sin0 = sin;
  }
  return 2 * (sum < 0 ? sum + 2 * Math.PI : sum);
}

const reverseRing = (ring: number[]) =>
  ring
    .slice()
    .reverse()
    .map((i) => ~i);

/** Wind outer rings and holes the way d3-geo expects. Returns the number of rings reversed. */
function fixPolygon(rings: number[][], arcs: Pos[][], budget: Budget): number {
  let fixed = 0;
  rings.forEach((ring, k) => {
    const coords = ringCoords(ring, arcs, budget);
    if (coords.length < 4) return;
    const small = sphericalRingArea(coords) < 2 * Math.PI;
    // Outer rings enclose the small side; holes are wound the other way.
    if ((k === 0 && !small) || (k > 0 && small)) {
      rings[k] = reverseRing(ring);
      fixed++;
    }
  });
  return fixed;
}

/** The leaf geometries of `g`, collected into one array (no per-level copies). */
function geometries(g: Geometry, out: Geometry[] = []): Geometry[] {
  if (g.type === "GeometryCollection")
    (g.geometries ?? []).forEach((c) => {
      geometries(c, out);
    });
  else out.push(g);
  return out;
}

export interface CustomBasemap {
  /** Serialized topology to upload as `<chartId>.map.json`. */
  json: string;
  objectName: string;
  keys: string[];
  warnings: string[];
}

/**
 * GeoJSON → a TopoJSON topology Datawrapper accepts (every ring becomes its own arc; no arc
 * sharing or quantization, so the file is larger than mapshaper's but renders the same).
 */
export function geojsonToTopology(input: { type?: string; features?: unknown[] }): Topology {
  const features = (input.type === "Feature" ? [input] : (input.features ?? [])) as {
    properties?: Record<string, unknown>;
    geometry?: { type?: string; coordinates?: unknown };
  }[];
  const arcs: Pos[][] = [];
  const ring = (r: Pos[]) => {
    arcs.push(r.map(([x, y]) => [x, y] as Pos));
    return [arcs.length - 1];
  };
  const geometriesOut: Geometry[] = [];
  for (const f of features) {
    const g = f.geometry;
    if (g?.type === "Polygon")
      geometriesOut.push({
        type: "Polygon",
        arcs: (g.coordinates as Pos[][]).map(ring),
        properties: f.properties ?? {},
      });
    else if (g?.type === "MultiPolygon")
      geometriesOut.push({
        type: "MultiPolygon",
        arcs: (g.coordinates as Pos[][][]).map((poly) => poly.map(ring)),
        properties: f.properties ?? {},
      });
  }
  if (!geometriesOut.length)
    throw new TopoJsonError("The GeoJSON contains no Polygon or MultiPolygon features.");
  return {
    type: "Topology",
    arcs,
    objects: { regions: { type: "GeometryCollection", geometries: geometriesOut } },
  };
}

export function prepareTopology(input: unknown, keyAttr: string, labelAttr?: string): CustomBasemap {
  if (!input || typeof input !== "object") throw new TopoJsonError("map.topojson must be a TopoJSON object.");
  // Checked before any work is done on it. GeoJSON gets some room: its topology is a little smaller.
  const inputBytes = JSON.stringify(input).length;
  if (inputBytes > 2 * MAX_TOPOJSON_BYTES) throw tooLarge(inputBytes);
  let t = structuredClone(input) as Topology;
  const geoWarnings: string[] = [];
  if ((t as { type?: string }).type === "FeatureCollection" || (t as { type?: string }).type === "Feature") {
    t = geojsonToTopology(t as never);
    geoWarnings.push(
      "Converted the GeoJSON to TopoJSON (simplify large files with mapshaper for faster loading).",
    );
  }
  if (t.type !== "Topology" || !Array.isArray(t.arcs) || !t.objects || typeof t.objects !== "object")
    throw new TopoJsonError(
      'map.topojson must be a TopoJSON Topology ({"type": "Topology", "arcs": […], "objects": {…}}).',
    );
  const names = Object.keys(t.objects);
  if (!names.length) throw new TopoJsonError("The TopoJSON has no objects.");
  // The object with the most polygons holds the regions (others may be lines/labels).
  const polys = (name: string) =>
    geometries(t.objects[name]!).filter((g) => g.type === "Polygon" || g.type === "MultiPolygon");
  // Each object is scanned once (rescanning the best per name is quadratic); the first with the most wins.
  let objectName = names[0]!;
  let regions = polys(objectName);
  for (const n of names.slice(1)) {
    const p = polys(n);
    if (p.length > regions.length) {
      objectName = n;
      regions = p;
    }
  }
  if (!regions.length) throw new TopoJsonError("The TopoJSON contains no Polygon or MultiPolygon regions.");

  const arcs = decodeArcs(t);
  // Datawrapper expects longitude/latitude (WGS84); projected files (metres) render nothing.
  const off = arcs.some((arc) => arc.some(([x, y]) => Math.abs(x) > 180.5 || Math.abs(y) > 90.5));
  if (off)
    throw new TopoJsonError(
      "The coordinates are not longitude/latitude (WGS84), e.g. a projected file in metres. Reproject it first, e.g. in mapshaper: -proj wgs84.",
    );
  let fixed = 0;
  const budget: Budget = { points: MAX_RING_POINTS };
  const keys: string[] = [];
  let missingKey = 0;
  for (const g of regions) {
    if (g.type === "Polygon") fixed += fixPolygon(g.arcs as number[][], arcs, budget);
    else for (const p of g.arcs as number[][][]) fixed += fixPolygon(p, arcs, budget);
    const key = g.properties?.[keyAttr];
    if (key === undefined || key === null || key === "") missingKey++;
    else keys.push(String(key));
  }
  if (!keys.length) {
    const attrs = Object.keys(regions[0]?.properties ?? {});
    throw new TopoJsonError(
      `No region has the property "${keyAttr}". Available properties: ${attrs.join(", ") || "(none)"}. Set map.key_attr.`,
    );
  }
  const warnings: string[] = [...geoWarnings];
  if (missingKey) warnings.push(`${missingKey} region(s) have no "${keyAttr}" and cannot be colored.`);
  if (labelAttr && !regions.some((g) => g.properties?.[labelAttr] !== undefined))
    warnings.push(`No region has the label property "${labelAttr}".`);
  if (new Set(keys).size !== keys.length) warnings.push(`"${keyAttr}" is not unique across regions.`);
  if (fixed)
    warnings.push(`Reversed ${fixed} ring(s) that were wound the wrong way for Datawrapper's renderer.`);
  const json = JSON.stringify(t);
  if (json.length > MAX_TOPOJSON_BYTES) throw tooLarge(json.length);
  if (json.length > RECOMMENDED_TOPOJSON_BYTES)
    warnings.push(
      `The TopoJSON is ${Math.round(json.length / 1000)} KB; below 500 KB loads faster (simplify it, e.g. with mapshaper).`,
    );
  return { json, objectName, keys, warnings };
}
