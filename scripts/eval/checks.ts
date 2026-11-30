/**
 * Machine-readable checks for eval tasks. A check looks at the outcome of one agent run: the
 * charts in the fake API, the tool calls and the agent's final answer.
 *
 * Kinds
 *   equals    value at `path` equals `value` (numbers and numeric strings compare as numbers)
 *   contains  string contains `value` (case-insensitive) · array has an element matching `value`
 *             · object has the key `value`
 *   matches   value at `path` matches the regular expression `pattern` (`flags`, default "i")
 *   exists    `path` leads to something that is not empty ("", [], {} and null count as empty)
 *   count     number of values at `path` (elements of an array, entries of an object; a number
 *             counts as itself), optionally only those matching `where`, is `value`, or within
 *             `min`/`max`
 *   any       at least one of the checks in `of` passes
 *   custom    a named checker from CUSTOM_CHECKS (`name`, optional `path` and `args`)
 * `not: true` inverts a check. `label` is the check in plain words.
 *
 * Paths start at one of these roots and go on with keys, `[n]` and `*` (every element or value):
 *   chart    the chart the task is about: `target` of the task, else the first seeded chart,
 *            else the last chart created in the run. Besides the API fields it has `rows` (the
 *            CSV as objects), `columns` (the CSV header) and `markers` (locator maps).
 *   charts   all charts that still exist · created: the charts created in the run
 *   seed     the seeded charts by id, as they were before the run
 *   calls    the tool calls: { tool, args, isError, chars, inputRequired? }
 *   answer   the agent's final message · folders · quota: { creates, publishes, exports }
 * A key with a dot or bracket is written as ["a.b"]: chart.metadata.visualize.lines["Q1.2024"].
 */
import { BASEMAPS, type FakeChart, type FakeFolder, type FakeQuota } from "./fake-api.js";

interface Base {
  label: string;
  not?: boolean;
}
export type Check = Base &
  (
    | { kind: "equals"; path: string; value: unknown }
    | { kind: "contains"; path: string; value: unknown }
    | { kind: "matches"; path: string; pattern: string; flags?: string }
    | { kind: "exists"; path: string }
    | { kind: "count"; path: string; where?: unknown; value?: number; min?: number; max?: number }
    | { kind: "any"; of: Check[] }
    | { kind: "custom"; name: string; path?: string; args?: Record<string, unknown> }
  );

export interface CallEntry {
  tool: string;
  args?: Record<string, unknown>;
  isError: boolean;
  chars: number;
  inputRequired?: boolean;
  [k: string]: unknown;
}

export type ChartView = FakeChart & {
  rows: Record<string, string>[];
  columns: string[];
  markers: Record<string, unknown>[];
};

export interface Outcome {
  chart: ChartView | undefined;
  charts: ChartView[];
  created: ChartView[];
  seed: Record<string, ChartView>;
  calls: CallEntry[];
  answer: string;
  folders: FakeFolder[];
  quota: FakeQuota;
}

export interface CheckResult {
  label: string;
  pass: boolean;
  /** What was found, for the report of failed checks. */
  detail: string;
}

// ------------------------------------------------------------------ chart views

/** A small CSV reader (quotes, commas or semicolons or tabs); enough for chart data in evals. */
export function parseCsv(text: string): { columns: string[]; rows: Record<string, string>[] } {
  const first = text.split("\n", 1)[0] ?? "";
  const sep = ["\t", ";", ","].find((s) => first.includes(s)) ?? ",";
  const table: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      table.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || row.length) table.push([...row, cell]);
  const [header = [], ...body] = table.filter((r) => r.some((c) => c.trim()));
  const columns = header.map((h) => h.trim());
  return {
    columns,
    rows: body.map((r) => Object.fromEntries(columns.map((c, i) => [c, (r[i] ?? "").trim()]))),
  };
}

/** Adds `rows`, `columns` and `markers` to a chart of the fake API. */
export function chartView(chart: FakeChart): ChartView {
  const data = typeof chart.data === "string" ? chart.data : "";
  let markers: Record<string, unknown>[] = [];
  let table: ReturnType<typeof parseCsv> = { columns: [], rows: [] };
  if (data.trimStart().startsWith("{")) {
    try {
      markers = (JSON.parse(data) as { markers?: Record<string, unknown>[] }).markers ?? [];
    } catch {
      /* not JSON after all */
    }
  } else table = parseCsv(data);
  return { ...chart, ...table, markers };
}

// ------------------------------------------------------------------ paths and comparison

type Token = string | number | typeof ALL;
const ALL = Symbol("*");

function tokens(path: string): Token[] {
  const out: Token[] = [];
  const re = /\[(\d+)\]|\[\*\]|\["((?:[^"\\]|\\.)*)"\]|([^.[\]]+)/g;
  for (const m of path.matchAll(re)) {
    if (m[1] !== undefined) out.push(Number(m[1]));
    else if (m[2] !== undefined) out.push(m[2].replace(/\\(.)/g, "$1"));
    else if (m[3] !== undefined) out.push(m[3] === "*" ? ALL : m[3]);
    else out.push(ALL);
  }
  return out;
}

/** All values a path leads to (several with `*`); nothing when the path does not exist. */
export function resolve(root: unknown, path: string): unknown[] {
  let values: unknown[] = [root];
  for (const t of tokens(path)) {
    const next: unknown[] = [];
    for (const v of values) {
      if (v === null || typeof v !== "object") continue;
      if (t === ALL) next.push(...Object.values(v));
      else if (Array.isArray(v)) {
        if (/^\d+$/.test(String(t)) && Number(t) < v.length) next.push(v[Number(t)]);
      } else if (Object.hasOwn(v, String(t))) next.push((v as Record<string, unknown>)[String(t)]);
    }
    values = next;
  }
  return values.filter((v) => v !== undefined);
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function sameScalar(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || typeof a === "object" || typeof b === "object") return false;
  const [x, y] = [String(a).trim(), String(b).trim()];
  if (x === y) return true;
  return x !== "" && y !== "" && Number.isFinite(Number(x)) && Number(x) === Number(y);
}

/** Deep equality where 5, "5" and "5.0" are the same. */
export function same(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) || Array.isArray(b))
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (isObject(a) || isObject(b)) {
    if (!isObject(a) || !isObject(b)) return false;
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].every((k) => same(a[k], b[k]));
  }
  return sameScalar(a, b);
}

/** Whether `value` has everything `pattern` asks for (objects: the listed keys; rest: equal). */
export function matchesPattern(value: unknown, pattern: unknown): boolean {
  if (isObject(pattern))
    return isObject(value) && Object.entries(pattern).every(([k, p]) => matchesPattern(value[k], p));
  return same(value, pattern);
}

function isEmpty(v: unknown): boolean {
  if (v === null || v === undefined) return true;
  if (typeof v === "string") return v.trim() === "";
  if (Array.isArray(v)) return v.length === 0;
  if (isObject(v)) return Object.keys(v).length === 0;
  return false;
}

function has(container: unknown, value: unknown): boolean {
  if (typeof container === "string") return container.toLowerCase().includes(String(value).toLowerCase());
  if (Array.isArray(container))
    return container.some((el) =>
      typeof el === "string" && typeof value === "string"
        ? el.toLowerCase() === value.toLowerCase()
        : matchesPattern(el, value),
    );
  if (isObject(container)) return Object.hasOwn(container, String(value));
  return false;
}

const show = (values: unknown[]): string => {
  if (!values.length) return "nothing there";
  const text = JSON.stringify(values.length === 1 ? values[0] : values) ?? "undefined";
  return text.length > 160 ? `${text.slice(0, 157)}…` : text;
};

// ------------------------------------------------------------------ colors

/** [r, g, b] of a hex color, rgb() or one of a few color names; undefined for anything else. */
export function rgb(color: unknown): [number, number, number] | undefined {
  if (typeof color !== "string") return undefined;
  const c = color.trim().toLowerCase();
  const NAMED: Record<string, string> = {
    red: "#ff0000",
    green: "#008000",
    blue: "#0000ff",
    grey: "#808080",
    gray: "#808080",
    lightgrey: "#d3d3d3",
    lightgray: "#d3d3d3",
    darkgrey: "#a9a9a9",
    darkgray: "#a9a9a9",
    silver: "#c0c0c0",
    black: "#000000",
    white: "#ffffff",
    orange: "#ffa500",
    yellow: "#ffff00",
  };
  const hex = (NAMED[c] ?? c).match(/^#([0-9a-f]{3}|[0-9a-f]{6})(?:[0-9a-f]{2})?$/)?.[1];
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((h) => h + h).join("") : hex;
    return [0, 2, 4].map((i) => Number.parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
  }
  const fn = c.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/);
  return fn ? [Number(fn[1]), Number(fn[2]), Number(fn[3])] : undefined;
}

/** Hue in degrees and saturation 0–1 (HSL). */
function hueSaturation([r, g, b]: [number, number, number]): { hue: number; saturation: number } {
  const [x, y, z] = [r / 255, g / 255, b / 255];
  const max = Math.max(x, y, z);
  const min = Math.min(x, y, z);
  const d = max - min;
  if (d === 0) return { hue: 0, saturation: 0 };
  const l = (max + min) / 2;
  const hue = max === x ? ((y - z) / d + 6) % 6 : max === y ? (z - x) / d + 2 : (x - y) / d + 4;
  return { hue: hue * 60, saturation: d / (1 - Math.abs(2 * l - 1)) };
}

/** Hue ranges in degrees; red wraps around 0. */
const FAMILIES: Record<string, [from: number, to: number]> = {
  red: [340, 20],
  orange: [15, 45],
  yellow: [40, 70],
  green: [70, 170],
  blue: [170, 260],
  purple: [260, 340],
};

/** Whether a color belongs to a family: "grey" (r, g and b within 12 of each other) or a hue. */
export function inFamily(color: unknown, family: string): boolean {
  const c = rgb(color);
  if (!c) return false;
  const spread = Math.max(...c) - Math.min(...c);
  if (family === "grey" || family === "gray") return spread <= 12;
  const range = FAMILIES[family];
  if (!range) throw new Error(`unknown color family "${family}"`);
  const { hue, saturation } = hueSaturation(c);
  if (spread <= 12 || saturation < 0.2) return false;
  return range[0] > range[1] ? hue >= range[0] || hue <= range[1] : hue >= range[0] && hue <= range[1];
}

// ------------------------------------------------------------------ custom checkers

type Custom = (
  values: unknown[],
  args: Record<string, unknown>,
  outcome: Outcome,
  path: string | undefined,
) => { pass: boolean; detail: string };

const numeric = (s: string | undefined) => s !== undefined && s.trim() !== "" && Number.isFinite(Number(s));

/** Longitude/latitude pairs anywhere inside a marker's `coordinates`. */
function positions(v: unknown): [number, number][] {
  if (Array.isArray(v)) {
    if (v.length === 2 && typeof v[0] === "number" && typeof v[1] === "number") return [[v[0], v[1]]];
    return v.flatMap(positions);
  }
  return isObject(v) ? Object.values(v).flatMap(positions) : [];
}

export const CUSTOM_CHECKS: Record<string, Custom> = {
  /** args.family: grey, red, orange, yellow, green, blue or purple. One value at `path` must be in it. */
  "color-is": (values, args) => {
    const family = String(args.family);
    return { pass: values.some((v) => inFamily(v, family)), detail: show(values) };
  },

  /** No color at `path` is a pure screen color like #ff0000 or #00ff00 (needs at least one color). */
  "no-saturated-colors": (values) => {
    const colors = values.map(rgb).filter((c) => c !== undefined);
    const loud = values.filter((v) => {
      const c = rgb(v);
      return c && Math.max(...c) >= 250 && Math.min(...c) <= 5;
    });
    return {
      pass: colors.length > 0 && loud.length === 0,
      detail: colors.length ? (loud.length ? `saturated: ${show(loud)}` : show(values)) : "no colors set",
    };
  },

  /** The value at `path` is what the seeded chart with the same id had there. */
  "same-as-seed": (values, _args, outcome, path) => {
    const id = outcome.chart?.id;
    const before = id && path ? resolve({ chart: outcome.seed[id] }, path) : [];
    return {
      pass: !!id && !!outcome.seed[id] && same(values, before),
      detail: same(values, before) ? "unchanged" : `now ${show(values)}, seeded ${show(before)}`,
    };
  },

  /**
   * Choropleth maps: every row's region is a region of the basemap under the chart's key
   * (`visualize.map-key-attr`), and there are at least args.min rows. Custom basemaps are read
   * from the uploaded TopoJSON/GeoJSON.
   */
  "regions-matched": (_values, args, { chart }) => {
    const vis = (chart?.metadata.visualize ?? {}) as Record<string, unknown>;
    const key = String(vis["map-key-attr"] ?? "");
    const column = String((chart?.metadata.axes as Record<string, unknown> | undefined)?.keys ?? "");
    if (!chart || !key || !column) return { pass: false, detail: "no map key or region column" };
    let regions = BASEMAPS[String(vis.basemap)]?.values[key];
    if (!regions) {
      // A custom basemap: collect the key property of every feature or geometry in the upload.
      const found = new Set<string>();
      const walk = (v: unknown) => {
        if (Array.isArray(v)) v.forEach(walk);
        else if (isObject(v)) {
          if (isObject(v.properties) && v.properties[key] !== undefined) found.add(String(v.properties[key]));
          Object.values(v).forEach(walk);
        }
      };
      for (const asset of Object.values(chart.assets ?? {})) {
        try {
          walk(JSON.parse(asset));
        } catch {
          /* not JSON */
        }
      }
      regions = [...found];
    }
    const values = chart.rows.map((r) => r[column] ?? "");
    const missing = values.filter((v) => !regions.includes(v));
    const min = Number(args.min ?? 1);
    return {
      pass: values.length >= min && missing.length === 0,
      detail: `${values.length - missing.length}/${values.length} rows match ${String(vis.basemap)} by ${key}${missing.length ? `; not matched: ${missing.slice(0, 5).join(", ")}` : ""}`,
    };
  },

  /** Bars are sorted: by the chart option, or because the rows are in order of the first number column. */
  "bars-sorted": (_values, _args, { chart }) => {
    const vis = (chart?.metadata.visualize ?? {}) as Record<string, unknown>;
    if (vis["sort-bars"] === true) return { pass: true, detail: "sort-bars is on" };
    const column = chart?.columns.find(
      (c) => chart.rows.length > 0 && chart.rows.every((r) => numeric(r[c])),
    );
    if (!chart || !column) return { pass: false, detail: "no number column" };
    const nums = chart.rows.map((r) => Number(r[column]));
    const ordered = (dir: 1 | -1) => nums.every((n, i) => i === 0 || (n - nums[i - 1]!) * dir >= 0);
    return { pass: nums.length > 1 && (ordered(1) || ordered(-1)), detail: `${column}: ${nums.join(", ")}` };
  },

  /**
   * Two series share a point: some row has the same number in two columns while another row has
   * only one of them (a forecast line that starts at the last actual value).
   */
  "series-share-a-point": (_values, _args, { chart }) => {
    const cols = chart?.columns.slice(1) ?? [];
    for (const a of cols)
      for (const b of cols) {
        if (a >= b || !chart) continue;
        const both = chart.rows.filter((r) => numeric(r[a]) && numeric(r[b]));
        const split = chart.rows.some((r) => numeric(r[a]) !== numeric(r[b]));
        if (split && both.some((r) => Number(r[a]) === Number(r[b])))
          return { pass: true, detail: `${a} and ${b} meet` };
      }
    return { pass: false, detail: `columns ${chart?.columns.join(", ") ?? "none"}` };
  },

  /** Locator maps: every marker lies inside the map view (`visualize.view.fit`). */
  "markers-in-view": (_values, _args, { chart }) => {
    const fit = (
      (chart?.metadata.visualize as Record<string, unknown> | undefined)?.view as
        | { fit?: Record<string, [number, number]> }
        | undefined
    )?.fit;
    const points = positions((chart?.markers ?? []).map((m) => m.coordinates));
    if (!fit?.left || !fit.right || !fit.top || !fit.bottom || !points.length)
      return { pass: false, detail: fit ? "no markers" : "the view has no fitted bounds" };
    const outside = points.filter(
      ([lon, lat]) => lon < fit.left![0] || lon > fit.right![0] || lat < fit.bottom![1] || lat > fit.top![1],
    );
    return {
      pass: outside.length === 0,
      detail: `${points.length - outside.length}/${points.length} positions in view`,
    };
  },
};

// ------------------------------------------------------------------ evaluation

export function runCheck(check: Check, outcome: Outcome): CheckResult {
  // Without a chart nothing about "the chart" holds, not even an inverted check.
  if ("path" in check && /^chart\b(?!s)/.test(check.path ?? "") && !outcome.chart)
    return { label: check.label, pass: false, detail: "no chart" };
  const result = evaluate(check, outcome);
  return { label: check.label, pass: check.not ? !result.pass : result.pass, detail: result.detail };
}

function evaluate(check: Check, outcome: Outcome): { pass: boolean; detail: string } {
  if (check.kind === "any") {
    const results = check.of.map((c) => runCheck(c, outcome));
    return {
      pass: results.some((r) => r.pass),
      detail: results.map((r) => `${r.label}: ${r.detail}`).join(" | "),
    };
  }
  const values = "path" in check && check.path ? resolve(outcome, check.path) : [];
  switch (check.kind) {
    case "equals":
      return { pass: values.some((v) => same(v, check.value)), detail: show(values) };
    case "contains":
      return { pass: values.some((v) => has(v, check.value)), detail: show(values) };
    case "matches": {
      const re = new RegExp(check.pattern, check.flags ?? "i");
      return {
        pass: values.some((v) => re.test(typeof v === "string" ? v : (JSON.stringify(v) ?? ""))),
        detail: show(values),
      };
    }
    case "exists":
      return { pass: values.some((v) => !isEmpty(v)), detail: show(values) };
    case "count": {
      // One array or object at the end of the path counts by its elements or entries.
      const items = values.flatMap((v) =>
        Array.isArray(v) ? v : isObject(v) && values.length === 1 ? Object.values(v) : [v],
      );
      const n =
        // A single number is a counter itself (quota.creates).
        values.length === 1 && typeof values[0] === "number" && check.where === undefined
          ? values[0]
          : (check.where === undefined ? items : items.filter((v) => matchesPattern(v, check.where))).length;
      const pass =
        (check.value === undefined || n === check.value) &&
        (check.min === undefined || n >= check.min) &&
        (check.max === undefined || n <= check.max);
      return { pass, detail: `${n} found` };
    }
    case "custom": {
      const fn = CUSTOM_CHECKS[check.name];
      if (!fn) throw new Error(`unknown custom check "${check.name}"`);
      return fn(values, check.args ?? {}, outcome, check.path);
    }
  }
}

/** Problems in a check definition (unknown kind or checker, missing fields); empty when fine. */
export function validateCheck(check: Check, where: string): string[] {
  const c = check as Check & Record<string, unknown>;
  const problems: string[] = [];
  const need = (field: string) => {
    if (c[field] === undefined) problems.push(`${where}: "${c.kind}" needs "${field}"`);
  };
  if (typeof c.label !== "string" || !c.label) problems.push(`${where}: no label`);
  switch (c.kind) {
    case "equals":
    case "contains":
      need("path");
      need("value");
      break;
    case "matches":
      need("path");
      need("pattern");
      break;
    case "exists":
    case "count":
      need("path");
      break;
    case "any":
      if (!Array.isArray(c.of) || !c.of.length) problems.push(`${where}: "any" needs checks in "of"`);
      else problems.push(...c.of.flatMap((sub, i) => validateCheck(sub, `${where}.of[${i}]`)));
      break;
    case "custom":
      if (!CUSTOM_CHECKS[String(c.name)]) problems.push(`${where}: unknown custom check "${String(c.name)}"`);
      break;
    default:
      problems.push(`${where}: unknown kind "${String((c as { kind?: unknown }).kind)}"`);
  }
  const root = typeof c.path === "string" ? c.path.split(/[.[]/, 1)[0] : undefined;
  const ROOTS = ["chart", "charts", "created", "seed", "calls", "answer", "folders", "quota"];
  if (root !== undefined && !ROOTS.includes(root))
    problems.push(`${where}: path "${String(c.path)}" starts at an unknown root`);
  return problems;
}
