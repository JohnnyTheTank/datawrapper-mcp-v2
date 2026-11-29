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

export const MAX_TOPOJSON_BYTES = 5_000_000;

export class TopoJsonError extends Error {}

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

function ringCoords(ring: number[], arcs: Pos[][]): Pos[] {
  const out: Pos[] = [];
  for (const i of ring) {
    const arc = i >= 0 ? arcs[i] : arcs[~i]?.slice().reverse();
    if (!arc) throw new TopoJsonError(`Arc index ${i} does not exist.`);
    out.push(...(out.length ? arc.slice(1) : arc));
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
function fixPolygon(rings: number[][], arcs: Pos[][]): number {
  let fixed = 0;
  rings.forEach((ring, k) => {
    const coords = ringCoords(ring, arcs);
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

function geometries(g: Geometry): Geometry[] {
  return g.type === "GeometryCollection" ? (g.geometries ?? []).flatMap(geometries) : [g];
}

export interface CustomBasemap {
  /** Serialized topology to upload as `<chartId>.map.json`. */
  json: string;
  objectName: string;
  keys: string[];
  warnings: string[];
}

export function prepareTopology(input: unknown, keyAttr: string, labelAttr?: string): CustomBasemap {
  const t = structuredClone(input) as Topology;
  if (!t || typeof t !== "object") throw new TopoJsonError("map.topojson must be a TopoJSON object.");
  if ((t as { type?: string }).type === "FeatureCollection" || (t as { type?: string }).type === "Feature")
    throw new TopoJsonError(
      "This is GeoJSON; Datawrapper only accepts TopoJSON for custom basemaps. Convert it first (e.g. mapshaper.org → Export → TopoJSON).",
    );
  if (t.type !== "Topology" || !Array.isArray(t.arcs) || !t.objects || typeof t.objects !== "object")
    throw new TopoJsonError(
      'map.topojson must be a TopoJSON Topology ({"type": "Topology", "arcs": […], "objects": {…}}).',
    );
  const names = Object.keys(t.objects);
  if (!names.length) throw new TopoJsonError("The TopoJSON has no objects.");
  // The object with the most polygons holds the regions (others may be lines/labels).
  const polys = (name: string) =>
    geometries(t.objects[name]!).filter((g) => g.type === "Polygon" || g.type === "MultiPolygon");
  const objectName = names.reduce((best, n) => (polys(n).length > polys(best).length ? n : best), names[0]!);
  const regions = polys(objectName);
  if (!regions.length) throw new TopoJsonError("The TopoJSON contains no Polygon or MultiPolygon regions.");

  const arcs = decodeArcs(t);
  let fixed = 0;
  const keys: string[] = [];
  let missingKey = 0;
  for (const g of regions) {
    if (g.type === "Polygon") fixed += fixPolygon(g.arcs as number[][], arcs);
    else for (const p of g.arcs as number[][][]) fixed += fixPolygon(p, arcs);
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
  const warnings: string[] = [];
  if (missingKey) warnings.push(`${missingKey} region(s) have no "${keyAttr}" and cannot be colored.`);
  if (labelAttr && !regions.some((g) => g.properties?.[labelAttr] !== undefined))
    warnings.push(`No region has the label property "${labelAttr}".`);
  if (new Set(keys).size !== keys.length) warnings.push(`"${keyAttr}" is not unique across regions.`);
  if (fixed)
    warnings.push(`Reversed ${fixed} ring(s) that were wound the wrong way for Datawrapper's renderer.`);
  const json = JSON.stringify(t);
  if (json.length > MAX_TOPOJSON_BYTES)
    throw new TopoJsonError(
      `The TopoJSON is ${(json.length / 1e6).toFixed(1)} MB; keep it under 5 MB (simplify it, e.g. with mapshaper).`,
    );
  return { json, objectName, keys, warnings };
}
