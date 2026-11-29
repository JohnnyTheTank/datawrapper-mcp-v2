/**
 * Parliament seat charts (hemicycles) as choropleth maps on a generated basemap: every seat is a
 * small circle "region" keyed by its number, colored by party. This is how River charts draw a
 * House of Representatives (HN0nl). Coordinates sit near 0°/0° in a ±10° box, where the custom
 * basemap projection is practically flat.
 */

export interface HemicycleOptions {
  rows?: number;
}

export interface Seat {
  id: string;
  x: number;
  y: number;
}

const SCALE = 10;
const INNER = 0.4;

/** Seat positions from left to right (by angle), outer rows first at equal angles. */
export function hemicycleSeats(
  total: number,
  opts: HemicycleOptions = {},
): { seats: Seat[]; radius: number } {
  const rows = Math.max(1, Math.min(total, opts.rows ?? Math.max(2, Math.round(Math.sqrt(total / 3.2)))));
  const radii = Array.from({ length: rows }, (_, i) => (rows === 1 ? 1 : 1 - (i * (1 - INNER)) / (rows - 1)));
  const sum = radii.reduce((a, b) => a + b, 0);
  const counts = radii.map((r) => Math.max(1, Math.round((total * r) / sum)));
  // Fix rounding so the rows add up to the total (adjust the outer rows first).
  let diff = total - counts.reduce((a, b) => a + b, 0);
  for (let i = 0; diff !== 0; i = (i + 1) % rows) {
    if (diff > 0) {
      counts[i]!++;
      diff--;
    } else if (counts[i]! > 1) {
      counts[i]!--;
      diff++;
    }
  }
  const pos: { r: number; t: number }[] = [];
  radii.forEach((r, i) => {
    const n = counts[i]!;
    for (let j = 0; j < n; j++) pos.push({ r, t: n === 1 ? Math.PI / 2 : Math.PI - (Math.PI * j) / (n - 1) });
  });
  pos.sort((a, b) => b.t - a.t || b.r - a.r);
  const rowGap = rows === 1 ? 1 - INNER : (1 - INNER) / (rows - 1);
  const arcGap = (Math.PI * sum) / total;
  const radius = 0.42 * Math.min(rowGap, arcGap) * SCALE;
  const seats = pos.map((p, i) => ({
    id: String(i + 1),
    x: Math.round(p.r * Math.cos(p.t) * SCALE * 1e5) / 1e5,
    y: Math.round(p.r * Math.sin(p.t) * SCALE * 1e5) / 1e5,
  }));
  return { seats, radius };
}

/** GeoJSON FeatureCollection with one small circle per seat (property `seat`). */
export function hemicycleGeoJson(seats: Seat[], radius: number): Record<string, unknown> {
  const steps = 16;
  return {
    type: "FeatureCollection",
    features: seats.map((s) => {
      const ring: [number, number][] = [];
      for (let k = 0; k <= steps; k++) {
        const a = (-2 * Math.PI * k) / steps; // clockwise
        ring.push([
          Math.round((s.x + radius * Math.cos(a)) * 1e5) / 1e5,
          Math.round((s.y + radius * Math.sin(a)) * 1e5) / 1e5,
        ]);
      }
      return {
        type: "Feature",
        properties: { seat: s.id },
        geometry: { type: "Polygon", coordinates: [ring] },
      };
    }),
  };
}
