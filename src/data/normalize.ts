/**
 * Turns the data shapes an agent naturally produces (CSV text, row objects, column arrays,
 * external URLs) into what Datawrapper expects, and profiles every column.
 */
import Papa from "papaparse";
import * as z from "zod/v4";

export const MAX_ROWS = 10_000;

export const cellSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);

export const dataInputSchema = z
  .object({
    csv: z
      .string()
      .optional()
      .describe("CSV or TSV text with a header row. Delimiter is auto-detected (comma, semicolon, tab)."),
    rows: z
      .array(z.record(z.string(), cellSchema))
      .optional()
      .describe(
        'Array of row objects, e.g. [{"country":"France","gdp":2.9}]. Keys of the first row become columns.',
      ),
    columns: z
      .record(z.string(), z.array(cellSchema))
      .optional()
      .describe(
        'Column-oriented data, e.g. {"year":[2020,2021],"sales":[5,7]}. All arrays must have equal length.',
      ),
    external_url: z
      .url()
      .optional()
      .describe(
        "Public URL of a CSV (or JSON for locator maps) that Datawrapper fetches itself, making the chart update when the source changes (live data).",
      ),
    external_metadata_url: z
      .url()
      .optional()
      .describe(
        'With external_url: public URL of a JSON file with chart properties (e.g. {"title": …, "describe": {"intro": …}}) that the chart reads live, so titles and notes can change without republishing. Its values override the ones set on the chart.',
      ),
    google_sheet: z
      .url()
      .optional()
      .describe(
        "URL of a Google Sheet shared publicly ('Anyone with the link can view'). Datawrapper keeps the chart in sync.",
      ),
  })
  .describe("Exactly one data source. Use csv/rows/columns for inline data (≤10,000 rows).");

export type DataInput = z.infer<typeof dataInputSchema>;

export type ColumnType = "number" | "date" | "text";

export interface ColumnProfile {
  name: string;
  type: ColumnType;
  /** non-empty values */
  filled: number;
  empty: number;
  distinct: number;
  samples: string[];
  min?: number;
  max?: number;
  /** For numbers: all values within [0, 100] and the column looks like a share. */
  allPositive?: boolean;
  datePrecision?: "year" | "quarter" | "month" | "day" | "other";
  /** Detected number style if the column is numeric. */
  numberStyle?: "plain" | "en" | "de";
  hasPercent?: boolean;
  hasCurrency?: string;
}

export interface NormalizedData {
  kind: "inline" | "external" | "google_sheet";
  externalMetadataUrl?: string;
  csv?: string;
  externalUrl?: string;
  headers: string[];
  rows: string[][];
  rowCount: number;
  columns: ColumnProfile[];
  warnings: string[];
}

export class DataError extends Error {}

const NUMBER_EN =
  /^[-+−]?\(?[$€£¥]?\s?\d{1,3}(,\d{3})+(\.\d+)?\s?[%‰]?\)?$|^[-+−]?[$€£¥]?\s?\d+(\.\d+)?\s?[%‰]?$/;
const NUMBER_DE = /^[-+−]?[$€£¥]?\s?\d{1,3}(\.\d{3})+(,\d+)?\s?[%‰€]?$|^[-+−]?[$€£¥]?\s?\d+,\d+\s?[%‰€]?$/;
const EMPTY = /^(|-|–|—|n\/?a|na|null|nan|\.\.|\.\.\.)$/i;

const DATE_PATTERNS: [RegExp, ColumnProfile["datePrecision"]][] = [
  [/^(1[5-9]|20)\d{2}$/, "year"],
  [/^(1[5-9]|20)\d{2}\s?[-/]?\s?(Q|H)[1-4]$|^(Q|H)[1-4]\s?[-/]?\s?(1[5-9]|20)\d{2}$/i, "quarter"],
  [
    /^(1[5-9]|20)\d{2}[-/.](0?[1-9]|1[0-2])$|^(0?[1-9]|1[0-2])[-/.](1[5-9]|20)\d{2}$|^(1[5-9]|20)\d{2}M(0?[1-9]|1[0-2])$/,
    "month",
  ],
  [/^(1[5-9]|20)\d{2}[-/.](0?[1-9]|1[0-2])[-/.](0?[1-9]|[12]\d|3[01])([ T]\d{1,2}:\d{2}(:\d{2})?)?/, "day"],
  [/^(0?[1-9]|[12]\d|3[01])\.(0?[1-9]|1[0-2])\.(1[5-9]|20)?\d{2}$/, "day"],
  [/^(0?[1-9]|1[0-2])\/(0?[1-9]|[12]\d|3[01])\/(1[5-9]|20)?\d{2}$/, "day"],
  [
    /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|januar|februar|märz|mai|juni|juli|okt|dez)[a-zä]*\.?\s+(1[5-9]|20)\d{2}$/i,
    "month",
  ],
];

const BARE_MONTH_OR_DAY =
  /^(jan|feb|m[aä]r|apr|ma[iy]|jun|jul|aug|sep|o[ck]t|nov|de[cz])[a-zäéû]*\.?$|^(mon|tue|wed|thu|fri|sat|sun|mo|di|mi|do|fr|sa|so)[a-z]*\.?$/i;

/**
 * Month or weekday names without a year ("Jan", "February", "Mo"). Datawrapper parses such
 * columns as dates in the current year ("Jan 2026" axis labels), so they are pinned to text.
 */
export function isBareMonthOrWeekdayColumn(values: string[]): boolean {
  const filled = values.map((v) => v.trim()).filter((v) => v && !EMPTY.test(v));
  return filled.length >= 2 && filled.every((v) => BARE_MONTH_OR_DAY.test(v));
}

export function parseNumber(raw: string, style: "en" | "de" | "plain" = "plain"): number | undefined {
  let s = raw
    .trim()
    .replace(/−/g, "-")
    .replace(/[$€£¥%‰\s]/g, "");
  const negative = /^\(.*\)$/.test(s);
  s = s.replace(/[()]/g, "");
  if (style === "de") s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  const n = Number(s);
  if (!Number.isFinite(n)) return undefined;
  return negative ? -n : n;
}

function detectDate(values: string[]): ColumnProfile["datePrecision"] | undefined {
  if (!values.length) return undefined;
  for (const [re, precision] of DATE_PATTERNS) {
    if (values.every((v) => re.test(v.trim()))) return precision;
  }
  const isoish = values.every((v) => !Number.isNaN(Date.parse(v)) && /\d{4}/.test(v) && /[-/.]/.test(v));
  return isoish ? "other" : undefined;
}

export function profileColumn(name: string, raw: string[]): ColumnProfile {
  const values = raw.map((v) => (v ?? "").toString().trim());
  const filledValues = values.filter((v) => !EMPTY.test(v));
  const distinct = new Set(filledValues).size;
  const samples = [...new Set(filledValues)].slice(0, 5);
  const base = {
    name,
    filled: filledValues.length,
    empty: values.length - filledValues.length,
    distinct,
    samples,
  };

  const datePrecision = detectDate(filledValues);
  // Plain 4-digit years are numbers too; treat as dates only for typical year ranges.
  if (datePrecision && datePrecision !== "year") return { ...base, type: "date", datePrecision };

  const allEn = filledValues.length > 0 && filledValues.every((v) => NUMBER_EN.test(v));
  const allDe =
    filledValues.length > 0 && filledValues.every((v) => NUMBER_DE.test(v) || /^[-+−]?\d+$/.test(v));
  if (allEn || allDe) {
    const style: ColumnProfile["numberStyle"] =
      allEn && !allDe
        ? "en"
        : allDe && !allEn
          ? "de"
          : filledValues.some((v) => /,\d{3}(\D|$)/.test(v))
            ? "en"
            : "plain";
    const nums = filledValues
      .map((v) => parseNumber(v, style === "de" ? "de" : "en"))
      .filter((n) => n !== undefined);
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    if (datePrecision === "year" && nums.every((n) => Number.isInteger(n))) {
      return { ...base, type: "date", datePrecision: "year", min, max };
    }
    const currency = filledValues.find((v) => /[$€£¥]/.test(v))?.match(/[$€£¥]/)?.[0];
    return {
      ...base,
      type: "number",
      min,
      max,
      allPositive: min >= 0,
      numberStyle: style,
      hasPercent: filledValues.some((v) => v.includes("%")),
      ...(currency ? { hasCurrency: currency } : {}),
    };
  }
  if (datePrecision) return { ...base, type: "date", datePrecision };
  return { ...base, type: "text" };
}

function fromMatrix(headers: string[], rows: string[][], warnings: string[]): NormalizedData {
  if (headers.length === 0) throw new DataError("The data has no columns. Provide a header row.");
  const seen = new Map<string, number>();
  const cleanHeaders = headers.map((h, i) => {
    let name = (h ?? "").toString().trim() || `Column ${i + 1}`;
    const n = seen.get(name) ?? 0;
    seen.set(name, n + 1);
    if (n > 0) {
      warnings.push(`Duplicate column name "${name}" renamed to "${name} (${n + 1})".`);
      name = `${name} (${n + 1})`;
    }
    return name;
  });
  if (rows.length > MAX_ROWS) {
    throw new DataError(
      `The data has ${rows.length} rows; Datawrapper handles at most ${MAX_ROWS}. Aggregate, filter or sample the data first.`,
    );
  }
  if (rows.length === 0) warnings.push("The data has a header row but no data rows.");
  const columns = cleanHeaders.map((h, i) =>
    profileColumn(
      h,
      rows.map((r) => r[i] ?? ""),
    ),
  );
  const csv = Papa.unparse([cleanHeaders, ...rows], { newline: "\n" });
  return { kind: "inline", csv, headers: cleanHeaders, rows, rowCount: rows.length, columns, warnings };
}

function cellToString(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  return String(v);
}

export function parseCsv(text: string): { headers: string[]; rows: string[][]; delimiter: string } {
  const trimmed = text.replace(/^﻿/, "").trim();
  const parsed = Papa.parse<string[]>(trimmed, {
    skipEmptyLines: "greedy",
    delimitersToGuess: [",", ";", "\t", "|"],
  });
  const all = parsed.data as string[][];
  const [headers = [], ...rows] = all;
  return { headers, rows, delimiter: parsed.meta.delimiter };
}

/** Normalise any supported input. External sources are not fetched (Datawrapper does that). */
export function normalizeData(input: DataInput): NormalizedData {
  const given = (["csv", "rows", "columns", "external_url", "google_sheet"] as const).filter(
    (k) => input[k] !== undefined && input[k] !== null,
  );
  if (given.length !== 1) {
    throw new DataError(
      given.length === 0
        ? "No data given. Provide exactly one of: csv, rows, columns, external_url, google_sheet."
        : `Provide exactly one data source, got ${given.join(" + ")}.`,
    );
  }
  const warnings: string[] = [];
  if (input.external_metadata_url && !input.external_url)
    throw new DataError("external_metadata_url only works together with external_url (live data).");
  if (input.external_url) {
    return {
      kind: "external",
      externalUrl: input.external_url,
      externalMetadataUrl: input.external_metadata_url,
      headers: [],
      rows: [],
      rowCount: 0,
      columns: [],
      warnings,
    };
  }
  if (input.google_sheet) {
    if (!/docs\.google\.com\/spreadsheets/.test(input.google_sheet)) {
      throw new DataError("google_sheet must be a docs.google.com/spreadsheets URL.");
    }
    return {
      kind: "google_sheet",
      externalUrl: input.google_sheet,
      headers: [],
      rows: [],
      rowCount: 0,
      columns: [],
      warnings,
    };
  }
  if (input.csv !== undefined) {
    const { headers, rows } = parseCsv(input.csv);
    const width = headers.length;
    const ragged = rows.filter((r) => r.length !== width).length;
    if (ragged)
      warnings.push(`${ragged} row(s) have a different number of cells than the header (${width}).`);
    return fromMatrix(headers, rows, warnings);
  }
  if (input.rows) {
    if (input.rows.length === 0) throw new DataError("rows is empty.");
    const headers: string[] = [];
    for (const r of input.rows) for (const k of Object.keys(r)) if (!headers.includes(k)) headers.push(k);
    const rows = input.rows.map((r) => headers.map((h) => cellToString(r[h])));
    return fromMatrix(headers, rows, warnings);
  }
  const cols = input.columns!;
  const headers = Object.keys(cols);
  const lengths = new Set(headers.map((h) => cols[h]!.length));
  if (lengths.size > 1) {
    throw new DataError(
      `All column arrays must have the same length; got ${headers.map((h) => `${h}=${cols[h]!.length}`).join(", ")}.`,
    );
  }
  const n = cols[headers[0]!]?.length ?? 0;
  const rows = Array.from({ length: n }, (_, i) => headers.map((h) => cellToString(cols[h]![i])));
  return fromMatrix(headers, rows, warnings);
}

/** Summarise a profile for compact tool output. */
export function describeColumns(columns: ColumnProfile[]): string {
  return columns
    .map((c) => {
      const extra =
        c.type === "number"
          ? ` range ${fmt(c.min)}…${fmt(c.max)}${c.hasPercent ? ", %" : ""}${c.numberStyle === "de" ? ", German number format" : ""}`
          : c.type === "date"
            ? ` ${c.datePrecision ?? ""}`
            : ` ${c.distinct} distinct`;
      return `- "${c.name}" (${c.type}${extra}${c.empty ? `, ${c.empty} empty` : ""}) e.g. ${c.samples
        .slice(0, 3)
        .map((s) => JSON.stringify(s))
        .join(", ")}`;
    })
    .join("\n");
}

function fmt(n: number | undefined): string {
  if (n === undefined) return "?";
  return Math.abs(n) >= 1e6 ? n.toExponential(2) : String(Math.round(n * 1000) / 1000);
}
