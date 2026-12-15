/**
 * Data → chart-type recommendations and data/axis validation, following Datawrapper's own
 * chart-choice guidance (bars for comparisons, lines for time, pies only for few parts, …).
 */
import type { ChartTypeInfo } from "../catalog/registry.js";
import { type ColumnProfile, durationSeconds, type NormalizedData, parseNumber } from "./normalize.js";
import { panelGroups } from "./panels.js";

export interface Recommendation {
  type: string;
  reason: string;
  axes?: Record<string, string | string[]>;
}

/** Column names of region identifiers (names or codes) that a map can be keyed by. */
export const GEO_KEY =
  /^(iso|iso2|iso3|iso_?a[23]|country ?code|ags|rs|fips|county_?fips|geoid|nuts(_?id)?|kreis|gemeinde|code|id|geo|key|state|bundesland|county|land|country|region|zip|zip_?code|zcta|postal|post_?code|postcode|plz|subdivision|ward|district|municipality|municipio|entidad|provinc[ei]a?|departamento|commune|cd_\w+|\w+_(code|id|fips|geoid))$/i;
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

  // Region names or codes; numeric codes (ZIP, FIPS, GEOID) count when the header says so.
  const isCodeLike = (c: ColumnProfile) =>
    c.type === "text" ||
    (c.type === "number" && !c.duration && Number.isInteger(c.min) && Number.isInteger(c.max));
  const geo =
    cols.find((c) => isCodeLike(c) && GEO_KEY.test(c.name)) ??
    texts.find((c) => c.samples.every((s) => /^[A-Z]{2,3}$/.test(s)));
  const geoValue = numeric.find((c) => c !== geo);
  if (geo && geoValue && n >= 5 && !(lat && lon)) {
    recs.push({
      type: "d3-maps-choropleth",
      reason: `"${geo.name}" looks like region identifiers — a choropleth map colors each region by "${geoValue.name}". Use find_basemap + match_regions first.`,
      axes: { keys: geo.name, values: geoValue.name },
    });
  }

  const xCol =
    first && first !== geo && (first.type === "date" || (first.type === "number" && numeric.length > 1))
      ? first
      : dates[0];
  // One row per date and panel with several value columns: only small multiples read this as it is.
  const grouped = xCol ? panelGroups(data, { x: xCol.name }) : undefined;
  if (grouped && grouped.series.length >= 2) {
    recs.push({
      type: "multiple-lines",
      reason: `One row per "${grouped.x}" and "${grouped.group}" — small multiples with one panel per ${grouped.group} and ${grouped.series.length} lines in each.`,
      axes: { x: grouped.x, groups: grouped.group, y: grouped.series },
    });
  } else if (xCol) {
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
    if (axis.optional || axis.resolveOptional) continue;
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
  for (const c of cols) {
    if (c.type === "text" && c.samples.some((s) => /^\d+[.,]\d+$/.test(s)) && c.filled > 0) {
      warnings.push(
        `Column "${c.name}" mixes numbers and text and will be treated as text (a numeric column needs ≥90% numbers; units, footnotes and "n/a" are handled).`,
      );
    }
  }
  return { ok: errors.length === 0, errors, warnings };
}

export interface CanonicalResult extends NormalizedData {
  /** Units moved out of the cells, per column (→ number-prepend/append). */
  units: Record<string, { prepend?: string; append?: string }>;
}

/**
 * Rewrite cells to what Datawrapper parses reliably (see its "data checklist"):
 *  - numbers in any style (`1.234,5`, `1,234.5`, `38 394 105`, `1'234`) → plain `1234.5`;
 *    units (`$`, `%`, `kg`) and footnote markers (`†`, `[1]`) are stripped, the unit is returned
 *    so the caller can show it via number-prepend/append; non-numbers in numeric columns are emptied;
 *  - unambiguous day dates (`30.11.1999`, `11/30/1999`, `30-11-1999`, `1999 11 29`) → ISO.
 */
export function canonicalizeNumbers(data: NormalizedData): CanonicalResult {
  if (data.kind !== "inline") return { ...data, units: {} };
  const warnings = [...data.warnings];
  const units: CanonicalResult["units"] = {};
  const rewrite = new Map<number, (cell: string) => string>();

  data.columns.forEach((c, i) => {
    if (c.duration) {
      rewrite.set(i, (cell) => {
        const n = durationSeconds(cell);
        return n === undefined ? cell : String(n);
      });
      warnings.push(
        `Column "${c.name}": durations (h:mm:ss) uploaded as seconds and shown as h:mm:ss (number format "00:00:00").`,
      );
    } else if (c.type === "number") {
      const style = c.numberStyle === "de" ? "de" : "en";
      const invalid = new Set(c.invalid ?? []);
      rewrite.set(i, (cell) => {
        const t = cell.trim();
        if (!t) return cell;
        if (invalid.has(t)) return "";
        const n = parseNumber(t, style);
        return n === undefined ? cell : String(n);
      });
      if (c.unit) units[c.name] = c.unit;
      const notes: string[] = [];
      if (c.numberStyle === "de") notes.push("German number format converted");
      if (c.unit)
        notes.push(
          `unit "${(c.unit.prepend ?? "") + (c.unit.append ?? "").trim()}" moved to the number format`,
        );
      if (c.footnotes) notes.push(`${c.footnotes} footnote marker(s) removed (explain them in \`notes\`)`);
      if (c.approx?.length)
        notes.push(
          `${c.approx.length} approximate value(s) like "${c.approx[0]}" kept as plain numbers (Google Trends' "<1" means ~0)`,
        );
      if (c.invalid?.length)
        notes.push(
          `${c.invalid.length} non-numeric cell(s) emptied: ${c.invalid
            .slice(0, 5)
            .map((v) => `"${v}"`)
            .join(", ")}`,
        );
      if (c.yearLike) notes.push("values look like years but are kept as numbers (not the time axis)");
      if (notes.length) warnings.push(`Column "${c.name}": ${notes.join("; ")}.`);
    } else if (c.type === "date" && c.datePrecision === "day") {
      const order = dayOrder(data.rows.map((r) => r[i] ?? ""));
      if (order === "ambiguous") {
        warnings.push(
          `Column "${c.name}": dates like "${c.samples[0]}" are ambiguous (day/month or month/day?). Use ISO dates (YYYY-MM-DD).`,
        );
      } else if (order && order !== "ymd") {
        rewrite.set(i, (cell) => toIsoDay(cell, order) ?? cell);
        warnings.push(`Column "${c.name}": dates converted to ISO (YYYY-MM-DD).`);
      }
    }
  });
  if (!rewrite.size) return { ...data, warnings, units };
  const rows = data.rows.map((r) => r.map((cell, i) => rewrite.get(i)?.(cell) ?? cell));
  const csv = toCsv(data.headers, rows);
  return { ...data, rows, csv, warnings, units };
}

type DayOrder = "ymd" | "dmy" | "mdy";
const DAY_PARTS = /^(\d{1,4})[-/.\s](\d{1,2})[-/.\s](\d{2,4})(?=$|[ T]\d{1,2}:)/;

/** Which part is the day? Decided by values > 12; dots are always day.month.year. */
function dayOrder(values: string[]): DayOrder | "ambiguous" | undefined {
  const parts = values
    .map((v) => v.trim())
    .filter(Boolean)
    .map((v) => ({ v, m: v.match(DAY_PARTS) }));
  if (!parts.length || parts.some((p) => !p.m)) return undefined;
  if (parts.every((p) => p.m![1]!.length === 4)) return "ymd";
  if (parts.every((p) => p.v.includes("."))) return "dmy";
  const firstBig = parts.some((p) => Number(p.m![1]) > 12);
  const secondBig = parts.some((p) => Number(p.m![2]) > 12);
  if (firstBig && !secondBig) return "dmy";
  if (secondBig && !firstBig) return "mdy";
  return "ambiguous";
}

function toIsoDay(cell: string, order: DayOrder): string | undefined {
  const m = cell.trim().match(DAY_PARTS);
  if (!m) return undefined;
  const [a, b, c] = [m[1]!, m[2]!, m[3]!];
  const [y, mo, d] = order === "ymd" ? [a, b, c] : order === "dmy" ? [c, b, a] : [c, a, b];
  // Two-digit years (Datawrapper does not parse them): 00–49 → 20xx, 50–99 → 19xx.
  const year = y.length === 2 ? (Number(y) < 50 ? `20${y}` : `19${y}`) : y;
  const time = cell.trim().match(/[ T]\d{1,2}:\d{2}(:\d{2})?$/)?.[0] ?? "";
  return `${year}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}${time}`;
}

export function toCsv(headers: string[], rows: string[][]): string {
  return [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
}

function csvCell(v: string): string {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}
