/**
 * Turns the data shapes an agent naturally produces (CSV text, row objects, column arrays,
 * external URLs) into what Datawrapper expects, and profiles every column.
 */
import Papa from "papaparse";
import * as z from "zod/v4";

export const MAX_ROWS = 10_000;

/** Hard input limits: far above what makes a usable chart, low enough to protect the server. */
export const MAX_CSV_CHARS = 5_000_000;
export const MAX_INPUT_ROWS = 50_000;
export const MAX_INPUT_COLUMNS = 1_000;
const TOO_BIG = "Aggregate or filter the data first, or pass a public CSV URL as data.external_url.";

export const cellSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);

/** Caps the number of keys of a record schema (Zod has no built-in check for that). */
export function maxKeys<T extends z.ZodType<Record<string, unknown>>>(schema: T, max: number, what: string) {
  return schema.refine((o) => Object.keys(o).length <= max, {
    error: `At most ${max.toLocaleString("en-US")} ${what}.`,
  });
}

export const dataInputSchema = z
  .object({
    csv: z
      .string()
      .max(MAX_CSV_CHARS, {
        error: `data.csv is longer than ${MAX_CSV_CHARS.toLocaleString("en-US")} characters. ${TOO_BIG}`,
      })
      .optional()
      .describe("CSV or TSV text with a header row. Delimiter is auto-detected (comma, semicolon, tab)."),
    rows: z
      .array(maxKeys(z.record(z.string(), cellSchema), MAX_INPUT_COLUMNS, "columns per row"))
      .max(MAX_INPUT_ROWS, {
        error: `data.rows has more than ${MAX_INPUT_ROWS.toLocaleString("en-US")} rows. ${TOO_BIG}`,
      })
      .optional()
      .describe(
        'Array of row objects, e.g. [{"country":"France","gdp":2.9}]. Keys of the first row become columns.',
      ),
    columns: maxKeys(
      z.record(
        z.string(),
        z.array(cellSchema).max(MAX_INPUT_ROWS, {
          error: `A data.columns array has more than ${MAX_INPUT_ROWS.toLocaleString("en-US")} values. ${TOO_BIG}`,
        }),
      ),
      MAX_INPUT_COLUMNS,
      "columns in data.columns",
    )
      .optional()
      .describe(
        'Column-oriented data, e.g. {"year":[2020,2021],"sales":[5,7]}. All arrays must have equal length.',
      ),
    external_url: z
      .url()
      .optional()
      .describe(
        "Public URL of a CSV (or JSON for locator maps) that Datawrapper fetches itself (live data): every minute for 24 h after publishing, then hourly until 30 days after the last publish. Google Sheets links are turned into their CSV export URL.",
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
        "URL of a Google Sheet shared publicly ('Anyone with the link can view'). Datawrapper re-reads it when the chart is opened in its editor; published charts change on republish. For live updates pass the same URL as external_url.",
      ),
    pivot: z
      .object({
        index: z.string().describe("Column whose values become the rows (usually the x axis, e.g. 'Year')."),
        columns: z.string().describe("Column whose values become the new columns / series (e.g. 'Country')."),
        values: z.string().describe("Numeric column with the values."),
        aggregate: z
          .enum(["sum", "mean", "first"])
          .optional()
          .describe("How to combine duplicate index/column pairs (default sum)."),
      })
      .optional()
      .describe(
        "Long → wide: Datawrapper needs one column per series. Turns long data (Year, Country, Value) into wide data (Year, Germany, France, …) before upload.",
      ),
  })
  .describe(
    "Exactly one data source. Use csv/rows/columns for inline data (best below ~10,000 rows; line charts below ~1,000 points).",
  );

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
  datePrecision?: "year" | "quarter" | "month" | "week" | "day" | "other";
  /** Detected number style if the column is numeric. */
  numberStyle?: "plain" | "en" | "de";
  hasPercent?: boolean;
  hasCurrency?: string;
  /** Unit written in the cells (`$1,200`, `12 %`, `5 kg`), moved to number-prepend/append. */
  unit?: { prepend?: string; append?: string };
  /** Cells of a numeric column that are not numbers (Datawrapper drops them: ≥90% rule). */
  invalid?: string[];
  /** Cells with footnote markers (`28.4†`, `1,303[1]`) or approximations (`<1`). */
  footnotes?: number;
  approx?: string[];
  /** Integers 1500–2099 in a value column: kept as numbers, not years. */
  yearLike?: boolean;
  /** Digit-only codes with leading zeros (FIPS, ZIP, AGS): text so the zeros survive. */
  code?: boolean;
  /** h:mm:ss durations: uploaded as seconds and shown with the number format "00:00:00". */
  duration?: boolean;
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
  /** Indices of columns whose header cell was empty (tables merge them with their left neighbor). */
  blankHeaders?: number[];
}

export class DataError extends Error {}

/** Number cores after units, footnotes and space/apostrophe thousands separators are removed. */
const CORE_EN = /^[-+]?\(?\d{1,3}(,\d{3})+(\.\d+)?\)?$|^[-+]?\(?\d+(\.\d+)?\)?$|^[-+]?\.\d+$/;
const CORE_DE = /^[-+]?\(?\d{1,3}(\.\d{3})+(,\d+)?\)?$|^[-+]?\(?\d+,\d+\)?$|^[-+]?\d+$/;
const EMPTY = /^(|-|–|—|n\/?a|na|n\.\s?a\.|null|nan|\.\.|\.\.\.|k\.\s?a\.?|n\.\s?v\.?|n\/d|x)$/i;
const FOOTNOTE_BRACKET = /\[\^?\w{1,4}\]$/;
const FOOTNOTE_MARK = /[*†‡§¹²³⁴⁵⁶⁷⁸⁹⁰]/;
const APPROX = /^([<>≤≥~≈]|ca\.\s?)\s?/i;
const CURRENCY = /^(US\$|[$€£¥₹]|CHF|EUR|USD|GBP)\s?/;
const SUFFIX = /\s?(%|‰|[€$£¥₹]|Mio\.?|Mrd\.?|bn|[a-zA-Zµ°][a-zA-Zµ°²³]{0,5}(\/[a-zA-Z]{1,3})?)$/;

export interface NumberCell {
  core: string;
  prefix: string;
  suffix: string;
  footnote: boolean;
  approx?: string;
}

/**
 * Start of a trailing footnote marker ("[1]", "[^a]", "*", "†", "¹²"), or undefined. Scans from
 * the end: an unanchored regex ending in `$` backtracks quadratically on long cells.
 */
function footnoteStart(s: string): number | undefined {
  // A bracket marker is at most 7 characters long ("[^abcd]").
  const tail = s.slice(-7);
  const bracket = tail.match(FOOTNOTE_BRACKET);
  if (bracket) return s.length - tail.length + bracket.index!;
  let i = s.length;
  while (i > 0 && FOOTNOTE_MARK.test(s[i - 1]!)) i--;
  return i < s.length ? i : undefined;
}

/** Split a cell like "~ $1 303,5 kg†" into its number core and the decoration around it. */
export function splitNumberCell(raw: string): NumberCell | undefined {
  let s = raw.trim().replace(/−/g, "-");
  if (!/\d/.test(s)) return undefined;
  let footnote = false;
  const fn = footnoteStart(s);
  if (fn !== undefined && /\d/.test(s.slice(0, fn))) {
    footnote = true;
    s = s.slice(0, fn).trim();
  }
  let approx: string | undefined;
  const ap = s.match(APPROX);
  if (ap) {
    approx = ap[1];
    s = s.slice(ap[0].length);
  }
  let sign = "";
  if (/^[-+]/.test(s)) {
    sign = s[0] === "-" ? "-" : "";
    s = s.slice(1).trim();
  }
  let prefix = "";
  const cur = s.match(CURRENCY);
  if (cur) {
    prefix = cur[1]!;
    s = s.slice(cur[0].length);
  }
  if (/^[-+]/.test(s) && !sign) {
    sign = s[0] === "-" ? "-" : "";
    s = s.slice(1).trim();
  }
  let suffix = "";
  const suf = s.match(SUFFIX);
  if (suf && /\d/.test(s.slice(0, suf.index))) {
    suffix = suf[1]!;
    s = s.slice(0, suf.index).trim();
  }
  // Thousands separators written as (narrow) spaces or apostrophes: 38 394 105, 1'234.
  s = s.replace(/(\d)[\s\u00a0\u202f'’](?=\d{3}(\D|$))/g, "$1");
  if (!/^\(?[\d.,]+\)?$/.test(s)) return undefined;
  return { core: sign + s, prefix, suffix, footnote, ...(approx ? { approx } : {}) };
}

const DATE_PATTERNS: [RegExp, ColumnProfile["datePrecision"]][] = [
  [/^(1[5-9]|20)\d{2}$/, "year"],
  [/^(1[5-9]|20)\d{2}\s?[-/]?\s?(Q|H)[1-4]$|^(Q|H)[1-4]\s?[-/]?\s?(1[5-9]|20)\d{2}$/i, "quarter"],
  [
    /^(1[5-9]|20)\d{2}[-/.](0?[1-9]|1[0-2])$|^(0?[1-9]|1[0-2])[-/.](1[5-9]|20)\d{2}$|^(1[5-9]|20)\d{2}M(0?[1-9]|1[0-2])$/,
    "month",
  ],
  [/^(1[5-9]|20)\d{2}\s(0?[1-9]|1[0-2])$|^(0?[1-9]|1[0-2])\s(1[5-9]|20)\d{2}$/, "month"],
  [/^(1[5-9]|20)\d{2}\s?-?\s?W(0?[1-9]|[1-4]\d|5[0-3])(-[1-7])?$/i, "week"],
  [
    /^(1[5-9]|20)\d{2}[-/.\s](0?[1-9]|1[0-2])[-/.\s](0?[1-9]|[12]\d|3[01])([ T]\d{1,2}:\d{2}(:\d{2})?)?/,
    "day",
  ],
  [/^(0?[1-9]|[12]\d|3[01])\.(0?[1-9]|1[0-2])\.(1[5-9]|20)?\d{2}$/, "day"],
  [/^(0?[1-9]|[12]\d|3[01])[/-](0?[1-9]|[12]\d|3[01])[/-](1[5-9]|20)?\d{2}$/, "day"],
  [
    /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|januar|februar|märz|mai|juni|juli|okt|dez)[a-zä]*\.?\s+(1[5-9]|20)\d{2}$/i,
    "month",
  ],
];

/** Decades ("1920s", "’90s", "80s", "1990er") are labels, not numbers with a unit. */
const DECADE = /^((1[5-9]|20)?\d0|['’]\d0)(s|er)$/i;

/**
 * Digit-only codes with a leading zero (FIPS "01001", ZIP "02134", AGS "01001") lose the zero as
 * numbers, so such columns stay text.
 */
export function isZeroPaddedCodeColumn(values: string[]): boolean {
  const filled = values.map((v) => v.trim()).filter((v) => v && !EMPTY.test(v));
  return filled.length > 0 && filled.every((v) => /^\d+$/.test(v)) && filled.some((v) => /^0\d+$/.test(v));
}

/** Durations written as h:mm:ss ("2:21:33", "12:05:09.4"), e.g. race or travel times. */
const DURATION = /^(\d{1,3}):([0-5]\d):([0-5]\d(\.\d+)?)$/;

/** Seconds of an h:mm:ss duration, or undefined. */
export function durationSeconds(raw: string): number | undefined {
  const m = raw.trim().match(DURATION);
  if (!m) return undefined;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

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
  const cell = splitNumberCell(raw);
  if (!cell) return undefined;
  let s = cell.core;
  const minus = s.startsWith("-");
  s = s.replace(/^[-+]/, "");
  const paren = /^\(.*\)$/.test(s);
  s = s.replace(/[()]/g, "");
  if (style === "de") s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  const n = Number(s);
  if (!Number.isFinite(n) || s === "") return undefined;
  return minus || paren ? -n : n;
}

function detectDate(values: string[]): ColumnProfile["datePrecision"] | undefined {
  if (!values.length) return undefined;
  for (const [re, precision] of DATE_PATTERNS) {
    if (values.every((v) => re.test(v.trim()))) return precision;
  }
  const isoish = values.every((v) => !Number.isNaN(Date.parse(v)) && /\d{4}/.test(v) && /[-/.]/.test(v));
  return isoish ? "other" : undefined;
}

/** Header words that mark a column of years as the time axis rather than a value. */
const DATE_HEADER =
  /year|jahr|date|datum|period|periode|zeit|time|ann[ée]e|año|anno|jaar|month|monat|quarter|quartal|week|woche|day|tag/i;

/**
 * Profile one column. `opts.first` marks the first column, whose 4-digit integers are years; in
 * other columns they are values (prices, counts) unless the header names a date.
 */
export function profileColumn(name: string, raw: string[], opts: { first?: boolean } = {}): ColumnProfile {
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

  if (filledValues.length && filledValues.every((v) => DECADE.test(v))) return { ...base, type: "text" };
  if (isZeroPaddedCodeColumn(filledValues)) return { ...base, type: "text", code: true };
  if (filledValues.length && filledValues.every((v) => DURATION.test(v))) {
    const secs = filledValues.map((v) => durationSeconds(v)!);
    return {
      ...base,
      type: "number",
      duration: true,
      min: Math.min(...secs),
      max: Math.max(...secs),
      allPositive: true,
      numberStyle: "plain",
    };
  }

  const datePrecision = detectDate(filledValues);
  // Plain 4-digit years are numbers too; treat as dates only for typical year ranges.
  if (datePrecision && datePrecision !== "year") return { ...base, type: "date", datePrecision };

  // Datawrapper types a column as numbers when at least 90% of its cells parse; the rest is dropped.
  const cells = filledValues.map((v) => ({ v, c: splitNumberCell(v) }));
  const isEn = (c: NumberCell | undefined) => !!c && CORE_EN.test(c.core);
  const isDe = (c: NumberCell | undefined) => !!c && CORE_DE.test(c.core);
  const nEn = cells.filter((x) => isEn(x.c)).length;
  const nDe = cells.filter((x) => isDe(x.c)).length;
  const need = Math.max(1, Math.ceil(filledValues.length * 0.9));
  if (filledValues.length > 0 && (nEn >= need || nDe >= need)) {
    const cores = cells.filter((x) => x.c).map((x) => x.c!.core);
    const style: ColumnProfile["numberStyle"] =
      nEn >= need && nDe < need
        ? "en"
        : nDe >= need && nEn < need
          ? "de"
          : cores.some((v) => /,\d{3}(\D|$)/.test(v))
            ? "en"
            : cores.some((v) => /^-?\d+,\d{1,2}$|\.\d{3},/.test(v))
              ? "de"
              : "plain";
    const ok = style === "de" ? isDe : isEn;
    const valid = cells.filter((x) => ok(x.c));
    const invalid = cells.filter((x) => !ok(x.c)).map((x) => x.v);
    const nums = valid
      .map((x) => parseNumber(x.v, style === "de" ? "de" : "en"))
      .filter((n): n is number => n !== undefined);
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    if (datePrecision === "year" && nums.every((n) => Number.isInteger(n))) {
      if (opts.first !== false || DATE_HEADER.test(name))
        return { ...base, type: "date", datePrecision: "year", min, max };
    }
    // The most common unit, when most cells carry it.
    const count = (key: "prefix" | "suffix") => {
      const tally = new Map<string, number>();
      for (const x of valid) {
        const u = x.c![key];
        if (u) tally.set(u, (tally.get(u) ?? 0) + 1);
      }
      const top = [...tally.entries()].sort((a, b) => b[1] - a[1])[0];
      return top && top[1] >= valid.length / 2 ? top[0] : undefined;
    };
    const prefix = count("prefix");
    const suffix = count("suffix");
    const unit =
      prefix || suffix
        ? {
            ...(prefix ? { prepend: prefix === "US$" ? "US$" : prefix } : {}),
            ...(suffix ? { append: /^[%‰]$/.test(suffix) ? suffix : ` ${suffix}` } : {}),
          }
        : undefined;
    const footnotes = valid.filter((x) => x.c!.footnote).length;
    const approx = valid.filter((x) => x.c!.approx).map((x) => x.v);
    const currency = valid.find((x) => /[$€£¥₹]/.test(x.c!.prefix + x.c!.suffix));
    return {
      ...base,
      type: "number",
      min,
      max,
      allPositive: min >= 0,
      numberStyle: style,
      hasPercent: valid.some((x) => x.c!.suffix === "%"),
      ...(currency ? { hasCurrency: (currency.c!.prefix + currency.c!.suffix).match(/[$€£¥₹]/)![0] } : {}),
      ...(unit ? { unit } : {}),
      ...(invalid.length ? { invalid } : {}),
      ...(footnotes ? { footnotes } : {}),
      ...(approx.length ? { approx } : {}),
      ...(datePrecision === "year" ? { yearLike: true } : {}),
    };
  }
  if (datePrecision) return { ...base, type: "date", datePrecision };
  return { ...base, type: "text" };
}

/** Long → wide (one column per value of `columns`), keeping the first-seen order of rows and series. */
export function pivotLong(
  headers: string[],
  rows: string[][],
  spec: NonNullable<DataInput["pivot"]>,
  warnings: string[],
): { headers: string[]; rows: string[][] } {
  const col = (name: string, role: string) => {
    const i = headers.findIndex((h) => (h ?? "").toString().trim() === name);
    if (i < 0)
      throw new DataError(
        `pivot.${role} "${name}" is not a column. Columns: ${headers.map((h) => `"${h}"`).join(", ")}.`,
      );
    return i;
  };
  const ix = col(spec.index, "index");
  const cx = col(spec.columns, "columns");
  const vx = col(spec.values, "values");
  const rowKeys: string[] = [];
  const seriesKeys: string[] = [];
  const cells = new Map<string, number[]>();
  for (const r of rows) {
    const k = (r[ix] ?? "").trim();
    const c = (r[cx] ?? "").trim();
    if (!k || !c) continue;
    if (!rowKeys.includes(k)) rowKeys.push(k);
    if (!seriesKeys.includes(c)) seriesKeys.push(c);
    const n = parseNumber(r[vx] ?? "");
    if (n === undefined) continue;
    const key = `${k}\u0000${c}`;
    (cells.get(key) ?? cells.set(key, []).get(key)!).push(n);
  }
  if (seriesKeys.length > 200)
    throw new DataError(
      `pivot.columns "${spec.columns}" has ${seriesKeys.length} distinct values; that is too many series. Filter the data first.`,
    );
  let dupes = 0;
  const agg = spec.aggregate ?? "sum";
  const outRows = rowKeys.map((k) => [
    k,
    ...seriesKeys.map((c) => {
      const vals = cells.get(`${k}\u0000${c}`);
      if (!vals?.length) return "";
      if (vals.length > 1) dupes++;
      const v =
        agg === "first"
          ? vals[0]!
          : agg === "mean"
            ? vals.reduce((a, b) => a + b, 0) / vals.length
            : vals.reduce((a, b) => a + b, 0);
      return String(Math.round(v * 1e9) / 1e9);
    }),
  ]);
  if (dupes)
    warnings.push(`pivot: ${dupes} index/column pair(s) occur more than once; combined with ${agg}.`);
  warnings.push(
    `Pivoted long data to ${rowKeys.length} rows × ${seriesKeys.length} series (${spec.index} × ${spec.columns}).`,
  );
  return { headers: [spec.index, ...seriesKeys], rows: outRows };
}

/** How the hint below starts; chart types that read long data drop it. */
export const LONG_FORMAT_HINT = "The data looks like long format";

/** Long data (two key columns + one value column, keys repeating) needs a pivot for most charts. */
function longFormatHint(headers: string[], rows: string[][], columns: ColumnProfile[]): string | undefined {
  if (rows.length < 4) return undefined;
  const numeric = columns.filter((c) => c.type === "number");
  const keys = columns.filter((c) => c.type !== "number");
  if (numeric.length !== 1 || keys.length < 2) return undefined;
  for (const a of keys) {
    for (const b of keys) {
      if (a === b) continue;
      const ia = headers.indexOf(a.name);
      const ib = headers.indexOf(b.name);
      const pairs = new Set(rows.map((r) => `${r[ia]}\u0000${r[ib]}`));
      const aRepeats = a.distinct < rows.length;
      const bRepeats = b.distinct < rows.length;
      // Prefer dates/years as the index.
      if (
        pairs.size === rows.length &&
        aRepeats &&
        bRepeats &&
        b.distinct <= 50 &&
        (a.type === "date" || b.type !== "date")
      )
        return `${LONG_FORMAT_HINT} (one row per ${a.name} and ${b.name}). Most charts need one column per series: pass data.pivot: {index: "${a.name}", columns: "${b.name}", values: "${numeric[0]!.name}"}.`;
    }
  }
  return undefined;
}

function fromMatrix(headers: string[], rows: string[][], warnings: string[]): NormalizedData {
  if (headers.length === 0) throw new DataError("The data has no columns. Provide a header row.");
  const seen = new Map<string, number>();
  const blankHeaders: number[] = [];
  const cleanHeaders = headers.map((h, i) => {
    let name = (h ?? "").toString().trim();
    if (!name) {
      blankHeaders.push(i);
      name = `Column ${i + 1}`;
    }
    const n = seen.get(name) ?? 0;
    seen.set(name, n + 1);
    if (n > 0) {
      warnings.push(`Duplicate column name "${name}" renamed to "${name} (${n + 1})".`);
      name = `${name} (${n + 1})`;
    }
    return name;
  });
  if (rows.length > MAX_ROWS) {
    warnings.push(
      `The data has ${rows.length.toLocaleString("en-US")} rows. Datawrapper has no hard limit, but charts get slow above ~${MAX_ROWS.toLocaleString("en-US")} rows (line charts above ~1,000 points); aggregate or sample where you can.`,
    );
  }
  if (rows.length === 0) warnings.push("The data has a header row but no data rows.");
  const columns = cleanHeaders.map((h, i) =>
    profileColumn(
      h,
      rows.map((r) => r[i] ?? ""),
      { first: i === 0 },
    ),
  );
  warnings.push(...headerWarnings(headers, rows, columns));
  const long = longFormatHint(cleanHeaders, rows, columns);
  if (long) warnings.push(long);
  const csv = Papa.unparse([cleanHeaders, ...rows], { newline: "\n" });
  return {
    kind: "inline",
    csv,
    headers: cleanHeaders,
    rows,
    rowCount: rows.length,
    columns,
    warnings,
    ...(blankHeaders.length ? { blankHeaders } : {}),
  };
}

/** A title row above the header or a second header row confuse Datawrapper's column typing. */
function headerWarnings(headers: string[], rows: string[][], columns: ColumnProfile[]): string[] {
  const out: string[] = [];
  const filled = headers.filter((h) => (h ?? "").toString().trim()).length;
  if (headers.length >= 3 && filled === 1 && (headers[0] ?? "").toString().trim())
    out.push(
      "The first row has only one filled cell — it looks like a title above the header. Remove it so the column names are the first row (put the title in `title`).",
    );
  const first = rows[0];
  if (first && rows.length >= 3) {
    // A text row on top of columns that are otherwise numeric = a second header row.
    const numericCols = columns.map((c, i) => (i > 0 && c.type === "text" ? i : -1)).filter((i) => i >= 0);
    const looksLikeHeader = numericCols.filter((i) => {
      const rest = rows.slice(1).map((r) => r[i] ?? "");
      const restNumeric = rest.filter((v) => splitNumberCell(v)).length >= rest.length * 0.9;
      return restNumeric && !splitNumberCell(first[i] ?? "") && (first[i] ?? "").trim() !== "";
    });
    if (
      looksLikeHeader.length >= Math.max(1, Math.ceil(numericCols.length / 2)) &&
      looksLikeHeader.length > 0
    )
      out.push(
        `The first data row ("${first.slice(0, 4).join('", "')}") looks like a second header row, so those columns are read as text. Merge the two header rows into one.`,
      );
  }
  return out;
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

/**
 * Google Sheets edit/view links → their CSV export URL (Datawrapper's live-data fetch needs CSV).
 * Published-to-web CSV links are kept. Returns undefined for other URLs.
 */
/** A link to a Google Sheet: https on docs.google.com below /spreadsheets/ (checked on the parsed URL). */
export function isGoogleSheetUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return (
      u.protocol === "https:" && u.hostname === "docs.google.com" && u.pathname.startsWith("/spreadsheets/")
    );
  } catch {
    return false;
  }
}

const isHttpUrl = (url: string) => /^https?:\/\//i.test(url);

/**
 * Whether `head` occurs in `url` with `tail` after it on the same line — what /head.*tail/ tests,
 * in linear time. That regex backtracks quadratically on a long URL that repeats `head`.
 */
function followedBy(url: string, head: string, tail: string): boolean {
  return url.split(/[\n\r\u2028\u2029]/).some((line) => {
    const at = line.indexOf(head);
    return at >= 0 && line.includes(tail, at + head.length);
  });
}

export function googleSheetCsvUrl(url: string): string | undefined {
  if (!/^https:\/\/docs\.google\.com\/spreadsheets\//.test(url)) return undefined;
  if (
    followedBy(url, "/pub?", "output=csv") ||
    followedBy(url, "/export?", "format=csv") ||
    url.includes("tqx=out:csv")
  )
    return url;
  const id = url.match(/\/spreadsheets\/d\/([A-Za-z0-9_-]{20,})/)?.[1];
  if (!id || id === "e") return url;
  const gid = url.match(/[#?&]gid=(\d+)/)?.[1];
  return `https://docs.google.com/spreadsheets/d/${id}/export?format=csv${gid ? `&gid=${gid}` : ""}`;
}

/** GitHub file pages (…/blob/<ref>/<path>) → the raw file, which is what a live-data fetch needs. */
export function githubRawUrl(url: string): string | undefined {
  const m = url.match(/^https:\/\/github\.com\/([^/]+)\/([^/]+)\/(?:blob|raw)\/([^?#]+)(?:[?#].*)?$/);
  return m ? `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}` : undefined;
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
  const finish = (headers: string[], rows: string[][]) => {
    if (!input.pivot) return fromMatrix(headers, rows, warnings);
    const p = pivotLong(headers, rows, input.pivot, warnings);
    return fromMatrix(p.headers, p.rows, warnings);
  };
  if (input.pivot && (input.external_url || input.google_sheet))
    throw new DataError(
      "data.pivot works with inline data (csv, rows, columns) only; live sources are not pivoted.",
    );
  if (input.external_metadata_url && !input.external_url)
    throw new DataError("external_metadata_url only works together with external_url (live data).");
  for (const k of ["external_url", "external_metadata_url"] as const)
    if (input[k] && !isHttpUrl(input[k])) throw new DataError(`${k} must be an http(s) URL.`);
  if (input.external_url) {
    const sheetCsv = googleSheetCsvUrl(input.external_url);
    if (sheetCsv && sheetCsv !== input.external_url)
      warnings.push(
        `external_url: using the Google Sheet's CSV export (${sheetCsv}) so Datawrapper can fetch it live.`,
      );
    const raw = githubRawUrl(input.external_url);
    if (raw) warnings.push(`external_url: using the raw GitHub file (${raw}); the file page is HTML.`);
    return {
      kind: "external",
      externalUrl: raw ?? sheetCsv ?? input.external_url,
      externalMetadataUrl: input.external_metadata_url,
      headers: [],
      rows: [],
      rowCount: 0,
      columns: [],
      warnings,
    };
  }
  if (input.google_sheet) {
    if (!isGoogleSheetUrl(input.google_sheet)) {
      throw new DataError(
        "google_sheet must be a Google Sheets link (https://docs.google.com/spreadsheets/…). For other sources use external_url.",
      );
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
    return finish(headers, rows);
  }
  if (input.rows) {
    if (input.rows.length === 0) throw new DataError("rows is empty.");
    const headers: string[] = [];
    for (const r of input.rows) for (const k of Object.keys(r)) if (!headers.includes(k)) headers.push(k);
    const rows = input.rows.map((r) => headers.map((h) => cellToString(r[h])));
    return finish(headers, rows);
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
  return finish(headers, rows);
}

/**
 * Summarise a profile for compact tool output. `variables` (column → tooltip/formula variable) adds
 * the variable where it is not simply the lower-cased name.
 */
export function describeColumns(columns: ColumnProfile[], variables?: Map<string, string>): string {
  return columns
    .map((c) => {
      const v = variables?.get(c.name);
      const variable = v !== undefined && v !== c.name.toLowerCase() ? `, variable \`${v}\`` : "";
      const extra =
        c.type === "number"
          ? ` range ${fmt(c.min)}…${fmt(c.max)}${c.hasPercent ? ", %" : ""}${c.numberStyle === "de" ? ", German number format" : ""}`
          : c.type === "date"
            ? ` ${c.datePrecision ?? ""}`
            : ` ${c.distinct} distinct`;
      return `- "${c.name}" (${c.type}${extra}${c.empty ? `, ${c.empty} empty` : ""}${variable}) e.g. ${c.samples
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
