/**
 * Data → chart-type recommendations and data/axis validation, following Datawrapper's own
 * chart-choice guidance (bars for comparisons, lines for time, pies only for few parts, …).
 */
import { type ChartTypeInfo, getChartType } from "../catalog/registry.js";
import type { ColumnProfile, NormalizedData } from "./normalize.js";

export interface Recommendation {
  type: string;
  reason: string;
  axes?: Record<string, string | string[]>;
}

const GEO_KEY =
  /^(iso|iso2|iso3|iso_?a[23]|country ?code|ags|rs|fips|nuts|kreis|gemeinde|code|id|geo|key|state|bundesland|county|land|country|region)$/i;
const LAT = /^(lat|latitude|breite|y)$/i;
const LON = /^(lon|lng|long|longitude|länge|laenge|x)$/i;

function rowSumsNear100(data: NormalizedData, numeric: ColumnProfile[]): boolean {
  if (numeric.length < 2 || !data.rows.length) return false;
  const idx = numeric.map((c) => data.headers.indexOf(c.name));
  return data.rows.every((r) => {
    const sum = idx.reduce((s, i) => s + (Number.parseFloat((r[i] ?? "").replace(",", ".")) || 0), 0);
    return Math.abs(sum - 100) <= 2;
  });
}

export function recommendCharts(data: NormalizedData): Recommendation[] {
  const cols = data.columns;
  const numeric = cols.filter((c) => c.type === "number");
  const dates = cols.filter((c) => c.type === "date");
  const texts = cols.filter((c) => c.type === "text");
  const first = cols[0];
  const recs: Recommendation[] = [];
  const n = data.rowCount;

  const lat = cols.find((c) => LAT.test(c.name) && c.type === "number");
  const lon = cols.find((c) => LON.test(c.name) && c.type === "number");
  if (lat && lon) {
    const value = numeric.find((c) => c !== lat && c !== lon);
    recs.push({
      type: "d3-maps-symbols",
      reason: `Columns "${lat.name}"/"${lon.name}" are coordinates — plot the points on a symbol map${value ? ` sized by "${value.name}"` : ""}.`,
      axes: { lat: lat.name, lon: lon.name, ...(value ? { area: value.name } : {}) },
    });
    if (n <= 15)
      recs.push({
        type: "locator-map",
        reason: "Few locations: a locator map shows them on a detailed map.",
      });
  }

  const geo =
    texts.find((c) => GEO_KEY.test(c.name)) ??
    texts.find((c) => c.samples.every((s) => /^[A-Z]{2,3}$/.test(s)));
  if (geo && numeric.length >= 1 && n >= 5 && !(lat && lon)) {
    recs.push({
      type: "d3-maps-choropleth",
      reason: `"${geo.name}" looks like region identifiers — a choropleth map colors each region by "${numeric[0]!.name}". Use find_basemap + match_regions first.`,
      axes: { keys: geo.name, values: numeric[0]!.name },
    });
  }

  const xCol =
    first && (first.type === "date" || (first.type === "number" && numeric.length > 1)) ? first : dates[0];
  if (xCol) {
    const series = numeric.filter((c) => c !== xCol);
    if (series.length >= 1) {
      if (n <= 24 && series.length === 1) {
        recs.push({
          type: "column-chart",
          reason: `Few time points (${n}) for one series — columns emphasise individual periods.`,
          axes: { labels: xCol.name, columns: series.map((s) => s.name) },
        });
      }
      if (series.length > 8) {
        recs.push({
          type: "multiple-lines",
          reason: `${series.length} series over time would overlap — small multiples keep them readable.`,
          axes: { x: xCol.name, y: series.map((s) => s.name) },
        });
      }
      recs.push({
        type: "d3-lines",
        reason: `"${xCol.name}" is a time axis with ${n} points — a line chart shows the trend${series.length > 1 ? ` of ${series.length} series` : ""}.`,
        axes: { x: xCol.name, y: series.map((s) => s.name) },
      });
      if (series.length >= 2 && series.every((s) => s.allPositive) && rowSumsNear100(data, series)) {
        recs.push({
          type: "d3-area",
          reason:
            "Shares add up to 100 per period — a stacked area (stack-to-100) shows the composition over time.",
        });
      }
      if (series.length >= 2 && n <= 12) {
        recs.push({
          type: "stacked-column-chart",
          reason: "Few periods with several parts — stacked columns show the composition per period.",
        });
      }
    }
  }

  const labelCol = texts[0] ?? (first?.type === "date" ? first : undefined);
  if (labelCol && !xCol) {
    const values = numeric;
    if (values.length === 1) {
      const v = values[0]!;
      const total = sumColumn(data, v);
      if (n >= 2 && n <= 6 && v.allPositive && (Math.abs(total - 100) <= 2 || Math.abs(total - 1) <= 0.02)) {
        recs.push({
          type: "d3-donuts",
          reason: `${n} parts that add up to a whole — a donut (or pie) works for ≤ 6 clearly different shares.`,
          axes: { labels: labelCol.name, slices: v.name },
        });
      }
      recs.push({
        type: "d3-bars",
        reason: `One value per category ("${labelCol.name}") — sorted bars are the clearest comparison.`,
        axes: { labels: labelCol.name, bars: v.name },
      });
      if (n > 40)
        recs.push({
          type: "tables",
          reason: `${n} rows is a lot for bars — a searchable table works better.`,
        });
    } else if (values.length === 2) {
      recs.push({
        type: "d3-arrow-plot",
        reason: `Two values per category — an arrow plot shows the change from "${values[0]!.name}" to "${values[1]!.name}".`,
        axes: { labels: labelCol.name, start: values[0]!.name, end: values[1]!.name },
      });
      recs.push({
        type: "d3-dot-plot",
        reason: "A dot plot compares both values on one scale.",
        axes: { labels: labelCol.name, "dots-multiple": values.map((c) => c.name) },
      });
      if (n >= 10) {
        recs.push({
          type: "d3-scatter-plot",
          reason: `With ${n} rows, a scatter plot reveals the relationship between "${values[0]!.name}" and "${values[1]!.name}".`,
          axes: { labels: labelCol.name, x: values[0]!.name, y: values[1]!.name },
        });
      }
    } else if (values.length > 2) {
      if (rowSumsNear100(data, values)) {
        recs.push({
          type: "d3-bars-stacked",
          reason: "Each row's values add up to 100 — stacked bars show the composition per category.",
          axes: { labels: labelCol.name, "bars-multiple": values.map((c) => c.name) },
        });
      }
      if (values.length >= 3 && n >= 10 && texts.length >= 1) {
        recs.push({
          type: "d3-scatter-plot",
          reason: "Several numeric variables per item — a scatter plot (x, y, size) can show relationships.",
          axes: { labels: labelCol.name, x: values[0]!.name, y: values[1]!.name, size: values[2]!.name },
        });
      }
      recs.push({
        type: values.length <= 4 ? "d3-bars-grouped" : "tables",
        reason:
          values.length <= 4
            ? `${values.length} values per category — grouped bars compare them side by side.`
            : `${values.length} values per category — a table (optionally with heatmap coloring) keeps them readable.`,
      });
    }
  }

  if (!recs.length || cols.length > 6) {
    recs.push({
      type: "tables",
      reason: "Many or mixed columns — a table shows exact values and can be searched.",
    });
  }
  const seen = new Set<string>();
  return recs
    .filter((r) => {
      if (seen.has(r.type)) return false;
      seen.add(r.type);
      return true;
    })
    .slice(0, 4);
}

function sumColumn(data: NormalizedData, c: ColumnProfile): number {
  const i = data.headers.indexOf(c.name);
  return data.rows.reduce((s, r) => s + (Number.parseFloat((r[i] ?? "").replace(",", ".")) || 0), 0);
}

export interface AxisCheck {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

/** Check that the data can feed the chart type's axes (column roles). */
export function checkDataForType(
  type: ChartTypeInfo,
  data: NormalizedData,
  explicitAxes?: Record<string, unknown>,
): AxisCheck {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (data.kind !== "inline" || type.dataFormat === "markers") return { ok: true, errors, warnings };
  const cols = data.columns;
  const byName = new Map(cols.map((c) => [c.name, c]));

  for (const [role, value] of Object.entries(explicitAxes ?? {})) {
    for (const name of Array.isArray(value) ? value : [value]) {
      if (typeof name === "string" && !byName.has(name)) {
        errors.push(
          `axes.${role} refers to column "${name}", which is not in the data. Columns: ${cols.map((c) => `"${c.name}"`).join(", ")}.`,
        );
      }
    }
  }

  const used = new Set<string>();
  for (const [role, axis] of Object.entries(type.axes)) {
    if (axis.optional) continue;
    const explicit = explicitAxes?.[role];
    if (explicit) {
      for (const name of Array.isArray(explicit) ? explicit : [explicit]) {
        const c = byName.get(String(name));
        if (c && !axis.accepts.includes(c.type)) {
          warnings.push(
            `axes.${role} = "${c.name}" is a ${c.type} column, but ${type.id} expects ${axis.accepts.join("/")} here.`,
          );
        }
      }
      continue;
    }
    const candidate = cols.find((c) => !used.has(c.name) && axis.accepts.includes(c.type));
    if (!candidate) {
      errors.push(
        `${type.title} (${type.id}) needs a ${axis.accepts.join(" or ")} column for "${role}", but none was found. Detected columns: ${cols
          .map((c) => `"${c.name}" (${c.type})`)
          .join(", ")}.`,
      );
    } else if (!axis.multiple) used.add(candidate.name);
  }

  const numeric = cols.filter((c) => c.type === "number");
  if (["d3-range-plot", "d3-arrow-plot"].includes(type.id) && numeric.length < 2) {
    errors.push(`${type.title} needs two numeric columns (start and end); found ${numeric.length}.`);
  }
  if (["d3-pies", "d3-donuts"].includes(type.id) && data.rowCount > 8) {
    warnings.push(
      `${data.rowCount} slices are hard to read in a ${type.title.toLowerCase()}; consider d3-bars.`,
    );
  }
  if (type.family === "lines" && data.rowCount < 4) {
    warnings.push(`Only ${data.rowCount} data points — a column chart may communicate better than a line.`);
  }
  if (type.id === "d3-bars" && data.rowCount > 40)
    warnings.push(`${data.rowCount} bars is a lot; consider a table or filtering.`);
  if (numeric.some((c) => c.numberStyle === "de")) {
    warnings.push(
      "Numbers in German format (1.234,5) were converted to plain numbers (1234.5) for reliable parsing.",
    );
  }
  for (const c of cols) {
    if (c.type === "text" && c.samples.some((s) => /^\d+[.,]\d+$/.test(s)) && c.filled > 0) {
      warnings.push(`Column "${c.name}" mixes numbers and text and will be treated as text.`);
    }
  }
  return { ok: errors.length === 0, errors, warnings };
}

/** Rewrite German-formatted numeric cells to plain numbers so Datawrapper parses them reliably. */
export function canonicalizeNumbers(data: NormalizedData): NormalizedData {
  if (data.kind !== "inline") return data;
  const deCols = data.columns
    .map((c, i) => (c.type === "number" && c.numberStyle === "de" ? i : -1))
    .filter((i) => i >= 0);
  if (!deCols.length) return data;
  const rows = data.rows.map((r) =>
    r.map((cell, i) => {
      if (!deCols.includes(i)) return cell;
      const t = cell.trim();
      if (!t || !/\d/.test(t)) return cell;
      const pct = t.endsWith("%") ? "%" : "";
      const neg = /^[-−]/.test(t) ? "-" : "";
      const num = t
        .replace(/[^\d,.]/g, "")
        .replace(/\./g, "")
        .replace(",", ".");
      return `${neg}${num}${pct}`;
    }),
  );
  const csvRows = [data.headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
  return { ...data, rows, csv: csvRows };
}

function csvCell(v: string): string {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function familyOf(id: string) {
  return getChartType(id)?.family;
}
