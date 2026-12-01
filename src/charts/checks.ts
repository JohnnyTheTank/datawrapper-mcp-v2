/**
 * Local checks for pitfalls the Datawrapper docs describe: charts that silently drop data or
 * render misleadingly, tooltip templates that cannot work, colors readers cannot tell apart,
 * HTML that breaks exports, locales and coordinates. All warnings, no API calls.
 */
import type { ChartTypeInfo } from "../catalog/registry.js";
import type { Style } from "../catalog/style.js";
import type { NormalizedData } from "../data/normalize.js";

export interface CheckInput {
  style?: Style;
  title?: string;
  intro?: string;
  notes?: string;
  byline?: string;
  alt_text?: string;
  language?: string;
  visualize?: Record<string, unknown>;
}

/** Datawrapper's output locales (docs: setting the output locale). */
const LOCALES = new Set(
  "ar-AE ar-EG ar-SA bg-BG ca-ES cs-CZ da-DK de-AT de-CH de-DE el-GR en-AU en-CA en-GB en-IE en-IN en-NZ en-US en-ZA es-AR es-CL es-CO es-ES es-MX es-PE es-US et-EE fa-IR fi-FI fil-PH fr-BE fr-CA fr-CH fr-FR ga-IE he-IL hi-IN hr-HR hu-HU id-ID is-IS it-CH it-IT ja-JP ko-KR lb-LU lt-LT lv-LV mk-MK ms-MY mt-MT nb-NO nl-BE nl-NL pl-PL pt-BR pt-PT ro-RO ru-RU sk-SK sl-SI sq-AL sr-SP sv-FI sv-SE th-TH tr-TR uk-UA vi-VN zh-CN zh-HK zh-TW".split(
    " ",
  ),
);
const EXTENDED_CHARSET = /^(bg|cs|el|hr|hu|lt|lv|mk|pl|ro|ru|sk|sl|sr|uk|vi|tr)-/;
const USD_LOCALES = /^(en-US|es-US|en-PR)$/;

const columnKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9_]/g, "_");
const num = (v: string | undefined) => Number.parseFloat(v ?? "");
const values = (data: NormalizedData, col: string) => {
  const i = data.headers.indexOf(col);
  return i < 0 ? [] : data.rows.map((r) => num(r[i])).filter(Number.isFinite);
};

/** Datawrapper's flag shortcodes: two-letter ISO codes in colons (:de:, :gb-sct:), anywhere in a cell. */
const FLAG_CODE = /(?:^|\s):[a-z]{2}(?:-[a-z]+)?:(?=\s|$)/;
const flagColumn = (data: NormalizedData) =>
  data.headers.find((_, i) => data.rows.some((r) => FLAG_CODE.test(r[i] ?? "")));

/** Markdown spans in a table cell: **bold**, ^superscript^, ~~~. */
const MARKDOWN_SPAN = /\*\*[^*]+\*\*|\^[^^]+\^|~~~/;
/**
 * Whether a table cell contains Markdown: the spans above, [links](url) or ![images](…).
 * Links and images are found per "](" in linear time, with the same matches as
 * `\[[^\]]+\]\([^)]+\)` and `!\[[^\]]*\]\(`: those regexes backtrack quadratically on a long
 * cell such as a run of "[", and the checks run synchronously on the event loop.
 */
export function hasMarkdown(cell: string): boolean {
  if (MARKDOWN_SPAN.test(cell)) return true;
  const lastParen = cell.lastIndexOf(")");
  for (let from = 0, p = cell.indexOf("]"); p !== -1; from = p + 1, p = cell.indexOf("]", from)) {
    if (cell[p + 1] !== "(") continue;
    const text = cell.slice(from, p); // everything since the previous "]"
    if (text.includes("![")) return true; // ![alt](
    const open = text.indexOf("[");
    // [text](url): non-empty text, a url that does not start with ")" and a ")" after it
    if (open !== -1 && open < text.length - 1 && cell[p + 2] !== ")" && lastParen > p + 2) return true;
  }
  return false;
}

/**
 * "{{ … }}" placeholders of a tooltip template: from "{{" to the first "}", which must be followed by
 * a second "}" — the matches of /\{\{([^}]*)\}\}/g, found in one pass. That regex rescanned the rest
 * of the template from every "{{", quadratic in the template's length.
 */
function placeholders(tpl: string): string[] {
  const out: string[] = [];
  let close = -1; // first "}" at or after i + 2 whenever close >= i + 2; only moves forward
  for (let i = tpl.indexOf("{{"); i !== -1; ) {
    if (close < i + 2) close = tpl.indexOf("}", i + 2);
    if (close === -1) break;
    if (tpl[close + 1] === "}") {
      out.push(tpl.slice(i, close + 2));
      i = tpl.indexOf("{{", close + 2);
    } else i = tpl.indexOf("{{", i + 1);
  }
  return out;
}

export function runChecks(
  type: ChartTypeInfo,
  data: NormalizedData | undefined,
  input: CheckInput,
): string[] {
  const w: string[] = [];
  const style = input.style ?? {};
  const inline = data?.kind === "inline" ? data : undefined;
  const numeric = inline?.columns.filter((c) => c.type === "number") ?? [];

  // -------------------------------------------------------------- rows Datawrapper does not draw
  if (inline) {
    const timeAxis = inline.columns[0]?.type === "date";
    if (type.family === "columns" && inline.rowCount > (timeAxis ? 300 : 100))
      w.push(
        `Column charts draw at most ${timeAxis ? "300 time periods" : "100 categories"}; ${inline.rowCount - (timeAxis ? 300 : 100)} row(s) would be cut off. Use a line chart, aggregate (e.g. monthly) or filter.`,
      );
    else if (
      type.family === "columns" &&
      !timeAxis &&
      inline.rows.some((r) => (r[0] ?? "").length > 15) &&
      inline.rowCount > 8
    )
      w.push(
        "Long category names on a column chart get rotated and are hard to read; horizontal bars (d3-bars) fit them better.",
      );
    if (type.family === "lines") {
      const points = inline.rowCount * Math.max(1, numeric.length);
      if (points > 1000)
        w.push(
          `${points.toLocaleString("en-US")} data points; line charts get slow above ~1,000. Aggregate (weekly/monthly) or sample.`,
        );
    }
    if (type.id === "d3-dot-plot" && numeric.length > 3)
      w.push(
        `${numeric.length} value columns: dot plots stay readable with up to 3 dots per row (5 at most). Pick the key columns or use a table.`,
      );
    if (type.id === "d3-arrow-plot" && numeric.length >= 2) {
      const [a, b] = [numeric[0]!.name, numeric[1]!.name];
      if (/^\d{4}$/.test(a.trim()) && /^\d{4}$/.test(b.trim()) && Number(a) > Number(b))
        w.push(`Arrows point from "${a}" to "${b}", i.e. back in time. Put the earlier year first.`);
    }
    if (type.family === "pies" && type.id !== "election-donut-chart") {
      const vals = numeric.flatMap((c) => values(inline, c.name));
      if (vals.some((v) => v < 0))
        w.push("Pie and donut charts cannot show negative values. Use a bar chart.");
      const first = numeric[0] ? values(inline, numeric[0].name) : [];
      const sum = first.reduce((a, b) => a + b, 0);
      if (
        first.length > 1 &&
        first.every((v) => v >= 0 && v <= 100) &&
        sum > 105 &&
        sum < 400 &&
        !style.as_percent
      )
        w.push(
          `The slices add up to ${Math.round(sum)} (not 100): a pie shows parts of one whole. If people could give several answers, use bars.`,
        );
    }
    if ((type.id === "d3-pies" || type.id === "d3-donuts") && !style.group_slices && inline.rowCount > 5)
      w.push(
        `${inline.rowCount} slices: pies and donuts read well with up to 5. Group the small ones (style.group_slices: {max: 5}) or use sorted bars.`,
      );
    // Category values that differ only by spaces split into separate groups/colors.
    for (const role of [style.group_by, style.color_by].filter(Boolean) as string[]) {
      const i = inline.headers.indexOf(role);
      if (i < 0) continue;
      const raw = new Set(inline.rows.map((r) => r[i] ?? ""));
      const trimmed = new Set([...raw].map((v) => v.trim()));
      if (trimmed.size < raw.size)
        w.push(
          `Column "${role}" has values that differ only by spaces ("Europe" vs "Europe "); trim them or they form separate groups.`,
        );
    }
  }

  if (inline) {
    const stacked =
      type.id === "d3-bars-stacked" ||
      type.id === "stacked-column-chart" ||
      (type.id === "d3-area" && style.stacked);
    const total = numeric.find((c) =>
      /^(total|sum|all|overall|gesamt|summe|insgesamt)$/i.test(c.name.trim()),
    );
    if (stacked && total && numeric.length > 2)
      w.push(
        `Column "${total.name}" is stacked on top of its own parts, which doubles every bar. Leave it out (hide_columns) — style.totals shows the sum.`,
      );
    if ((type.id === "multiple-lines" || type.id === "multiple-columns") && numeric.length > 12)
      w.push(
        `${numeric.length} panels: on a phone that is a long scroll. Show the ones the story needs (style.panels.hide) or say in the intro how the panels are sorted.`,
      );
    if (type.id === "d3-area" && inline.rowCount > 1 && inline.rowCount < 6)
      w.push(
        `Only ${inline.rowCount} dates: an area chart suggests a continuous trend between them; stacked columns show ${inline.rowCount} periods more honestly.`,
      );
    if (type.id === "d3-maps-choropleth" && numeric[0] && inline.rowCount >= 8) {
      const cs = style.color_scale;
      const even =
        !cs ||
        (!Array.isArray(cs.breaks) &&
          (cs.breaks ?? "equidistant") === "equidistant" &&
          (cs.interpolation ?? "linear") === "linear");
      const vals = values(inline, numeric[0].name).sort((a, b) => a - b);
      const [lo, hi, med] = [vals[0]!, vals[vals.length - 1]!, vals[Math.floor(vals.length / 2)]!];
      if (even && cs?.max === undefined && hi > lo && (med - lo) / (hi - lo) < 0.1)
        w.push(
          `"${numeric[0].name}" is skewed (median ${med}, maximum ${hi}): with evenly spaced colors most regions get the same light color. Use color_scale.breaks: "quantiles" (or interpolation: "quantiles"), or cap the scale with color_scale.max.`,
        );
    }
  }
  if (input.title && input.title.length > 100)
    w.push(
      `The title has ${input.title.length} characters; on a phone that is four or more lines. State the finding in one sentence and move the rest to the intro.`,
    );
  const distinctColors = new Set(Object.values(style.series_colors ?? {}).map((c) => c.toLowerCase()));
  if (distinctColors.size > 7)
    w.push(
      `${distinctColors.size} different colors in series_colors: readers can tell about 7 apart. Color the 1–3 that matter (style.highlight greys the rest), group small categories as "Other", or use small multiples.`,
    );

  // -------------------------------------------------------------- axes
  const yMin = style.y_range?.[0];
  if ((type.family === "bars" || type.family === "columns") && typeof yMin === "number" && yMin > 0)
    w.push(
      "Bars and columns always start at zero in Datawrapper (a truncated bar misleads), so the y_range minimum is ignored. To zoom in, use a dot or range plot, a line chart, or chart the differences.",
    );
  if (style.log_scale && inline) {
    const nonPos = numeric.some((c) => values(inline, c.name).some((v) => v <= 0));
    if (nonPos)
      w.push("A logarithmic scale cannot show zero or negative values; those points will be missing.");
  }

  // -------------------------------------------------------------- scatter trend lines
  if (
    style.trend_line &&
    typeof style.trend_line === "string" &&
    inline &&
    type.family === "scatter" &&
    numeric.length >= 2
  ) {
    const xs = values(inline, numeric[0]!.name);
    const ys = values(inline, numeric[1]!.name);
    if (["exponential", "power"].includes(style.trend_line) && ys.some((y) => y <= 0))
      w.push(`An ${style.trend_line} trend line needs y values above 0.`);
    if (style.trend_line === "linear" && xs.length === ys.length && xs.length > 2) {
      const n = xs.length;
      const mx = xs.reduce((a, b) => a + b, 0) / n;
      const my = ys.reduce((a, b) => a + b, 0) / n;
      let sxy = 0;
      let sxx = 0;
      let syy = 0;
      for (let i = 0; i < n; i++) {
        sxy += (xs[i]! - mx) * (ys[i]! - my);
        sxx += (xs[i]! - mx) ** 2;
        syy += (ys[i]! - my) ** 2;
      }
      const r2 = sxx && syy ? (sxy * sxy) / (sxx * syy) : 0;
      if (r2 < 0.1)
        w.push(
          `The linear trend explains little (R² = ${r2.toFixed(2)}); a trend line suggests a relationship the data does not show.`,
        );
    }
  }

  // -------------------------------------------------------------- tooltip templates
  const tooltip = typeof style.tooltip === "object" ? style.tooltip : undefined;
  if (tooltip && inline) {
    const keys = new Set(inline.headers.map(columnKey));
    const tpl = `${tooltip.title ?? ""} ${tooltip.body ?? ""}`;
    for (const expr of placeholders(tpl)) {
      const inner = expr.slice(2, -2).replace(/"[^"]*"|'[^']*'/g, "");
      // Lambdas in array functions: MAP(f(d) = d[0] * 2, list) — f and its parameters are no columns.
      const lambda = new Set<string>();
      for (const m of inner.matchAll(/\b([a-z])\(([a-z_, ]+)\)\s*=(?!=)/g)) {
        lambda.add(m[1]!);
        for (const prm of m[2]!.split(",")) lambda.add(prm.trim());
      }
      for (const id of inner.match(/[A-Za-z_][A-Za-z0-9_]*/g) ?? []) {
        if (lambda.has(id) && !keys.has(id)) continue;
        if (
          /^[A-Z][A-Z_]+$/.test(id) ||
          ["true", "false", "null", "and", "or", "not", "in", "symbols", "first", "length"].includes(id)
        )
          continue;
        if (/[A-Z]/.test(id) && keys.has(id.toLowerCase()))
          w.push(
            `Tooltip: "{{ ${id} }}" must be lower case ("${id.toLowerCase()}"); upper-case column keys do not render.`,
          );
        else if (!keys.has(id))
          w.push(`Tooltip: "${id}" is not a column key. Keys: ${[...keys].slice(0, 10).join(", ")}.`);
      }
      if (/\+\s*["']|["']\s*\+/.test(expr.slice(2, -2)))
        w.push("Tooltip: join text with CONCAT(a, b) instead of +.");
    }
    if (/<a\s|<details/i.test(tpl) && !tooltip.sticky)
      w.push(
        "Tooltip: links and <details> need sticky: true (readers must click the tooltip to keep it open).",
      );
  }

  // -------------------------------------------------------------- colors
  const colors = [...Object.values(style.series_colors ?? {}), ...(style.color_scale?.colors ?? [])].filter(
    (c): c is string => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c),
  );
  const clash = colorblindClash(colors);
  if (clash)
    w.push(
      `Colors ${clash[0]} and ${clash[1]} look alike for readers with ${clash[2]}; vary their lightness (one light, one dark) or use another hue.`,
    );
  const scale = style.color_scale?.colors;
  if (scale && scale.length >= 3 && style.color_scale?.center === undefined) {
    const l = scale.map(lightness);
    const up = l.every((v, i) => i === 0 || v <= l[i - 1]! + 2);
    const down = l.every((v, i) => i === 0 || v >= l[i - 1]! - 2);
    if (!up && !down)
      w.push(
        "color_scale.colors do not get steadily lighter or darker; sequential scales need a monotonic lightness to read as low → high.",
      );
  }
  if (style.color_scale && style.color_scale.center === undefined && inline && numeric[0]) {
    const vals = values(inline, numeric[0].name);
    if (vals.some((v) => v < 0) && vals.some((v) => v > 0))
      w.push(
        "The values have both signs: set color_scale.center: 0 with a diverging palette so zero is the neutral color.",
      );
  }
  // Colors that are hard to see or hard to look at (series_colors, base and negative color).
  const marks = [
    ...Object.entries(style.series_colors ?? {}),
    ["base_color", style.base_color] as const,
    ["negative_color", style.negative_color] as const,
  ]
    .map(([k, c]) => [k, typeof c === "string" ? fullHex(c) : undefined] as const)
    .filter((e): e is readonly [string, string] => !!e[1]);
  const faint = marks.filter(([, c]) => contrast(c, "#ffffff") < 1.25);
  if (faint.length && type.id !== "tables")
    w.push(
      `${faint.map(([k, c]) => `${c} (${k})`).join(", ")} ${faint.length > 1 ? "are" : "is"} almost invisible on a white background (contrast below 1.25:1). Use a darker shade; light grey for context should be about #cccccc or darker.`,
    );
  // Agents rarely read the color guidance, so the rule for rest categories is a hint as well.
  const rest = marks.filter(
    ([k, c]) =>
      /^(other|others|rest|misc|miscellaneous|unknown|no data|not specified|n\/a|sonstige|sonstiges|andere|übrige|keine angabe|unbekannt)$/i.test(
        k.trim(),
      ) && !isGrey(c),
  );
  if (rest.length)
    w.push(
      `"${rest[0]![0]}" has a color of its own (${rest[0]![1]}); a rest category reads as one more category that way. Grey (e.g. #a6a6a6) marks it as "everything else".`,
    );
  const neon = marks.filter(([, c]) => isNeon(c));
  if (neon.length)
    w.push(
      `${neon.map(([k, c]) => `${c} (${k})`).join(", ")}: fully saturated colors glare and look louder than their neighbours. Slightly muted versions read better (e.g. #c71e1d instead of #ff0000, #1d81a2 instead of #0000ff).`,
    );
  // Table cells: text must stay readable on its background (WCAG asks for 4.5:1; warn below 3:1).
  const cellPairs: [string, string, string][] = [];
  for (const [col, cc] of Object.entries(style.table?.cell_colors ?? {}))
    for (const cat of new Set([...Object.keys(cc.text ?? {}), ...Object.keys(cc.background ?? {})]))
      cellPairs.push([`${col} / ${cat}`, cc.text?.[cat] ?? "#333333", cc.background?.[cat] ?? "#ffffff"]);
  for (const row of style.table?.rows ?? [])
    if (row.color || row.background)
      cellPairs.push([`row ${row.row}`, row.color ?? "#333333", row.background ?? "#ffffff"]);
  const unreadable = cellPairs
    .map(([where, fg, bg]) => [where, fullHex(fg), fullHex(bg)] as const)
    .filter((p): p is readonly [string, string, string] => !!p[1] && !!p[2])
    .filter(([, fg, bg]) => contrast(fg, bg) < 3);
  if (unreadable.length)
    w.push(
      `Table text is hard to read: ${unreadable
        .slice(0, 4)
        .map(([where, fg, bg]) => `${where} (${fg} on ${bg}, ${contrast(fg, bg).toFixed(1)}:1)`)
        .join(
          "; ",
        )}. Aim for 4.5:1 — pastel backgrounds with dark text, or a light text color on dark fills.`,
    );
  if (type.id === "tables" && style.color_scale && style.legend === undefined)
    w.push("Tables with a heatmap need a color key: set style.legend: {title: …}.");

  // -------------------------------------------------------------- text and HTML
  const html = [input.title, input.intro, input.notes].filter(Boolean).join(" ");
  if (/<su[bp]>/i.test(html))
    w.push(
      "<sup>/<sub> break SVG/PDF exports; use Unicode superscripts (¹ ² ³ †) and explain them in the notes.",
    );
  if (/(src|href)=["']http:\/\//i.test(html))
    w.push("http:// links and images are blocked on https pages (mixed content); use https://.");
  if (input.byline && /<a\s/i.test(input.byline))
    w.push("Bylines cannot contain links; put the link in the notes.");
  if (input.alt_text && /<(b|i|strong|em|sup|sub)>/i.test(input.alt_text))
    w.push("alt_text is read aloud; leave out formatting tags (a <span lang> is fine).");

  // -------------------------------------------------------------- locale
  if (input.language) {
    if (input.language === "en-UK") w.push('language "en-UK" does not exist; British English is "en-GB".');
    else if (!LOCALES.has(input.language))
      w.push(
        `language "${input.language}" is not one of Datawrapper's output locales (e.g. en-US, en-GB, de-DE, fr-FR).`,
      );
    if (EXTENDED_CHARSET.test(input.language))
      w.push(
        `For ${input.language}, a theme with the extended character set may be needed (e.g. "Datawrapper (extended charset)", see list_themes).`,
      );
    const fmt = `${style.number_format ?? ""}${style.y_format ?? ""}`;
    if (fmt.includes("$") && !USD_LOCALES.test(input.language))
      w.push(
        `"$" in a number format shows the locale's currency (£ in en-GB, € in de-DE); use number_prepend: "$" for dollars.`,
      );
  }

  // -------------------------------------------------------------- tables: markdown and flags
  if (type.id === "tables" && inline) {
    const cells = inline.rows.flat();
    if (!style.table?.markdown && cells.some(hasMarkdown))
      w.push(
        "Cells contain Markdown (**bold**, [links](…), ![images](…)); set style.table.markdown: true to render it.",
      );
    const flagCol = flagColumn(inline);
    if (flagCol && !style.table?.flags && style.flags === undefined)
      w.push(
        `Column "${flagCol}" has country codes like :de:; set style.table.flags: ["${flagCol}"] to show them as flags.`,
      );
  }
  if ((type.family === "bars" || type.family === "dots") && inline) {
    const flagCol = flagColumn(inline);
    if (flagCol && style.flags === undefined && input.visualize?.["replace-flags"] === undefined)
      w.push(
        `Column "${flagCol}" has country codes like :de:; set style.flags: true (or "1x1"/"circle") to show them as flags instead of text.`,
      );
  }

  // -------------------------------------------------------------- symbol maps: coordinates
  if (type.id === "d3-maps-symbols" && inline) {
    const lat = inline.headers.find((h) => /^(lat|latitude|breite)$/i.test(h));
    const lon = inline.headers.find((h) => /^(lon|lng|long|longitude|länge)$/i.test(h));
    const raw = lat ? inline.rows.map((r) => r[inline.headers.indexOf(lat)] ?? "") : [];
    if (raw.some((v) => /°|′|'|"/.test(v)))
      w.push(
        `Coordinates like "${raw.find((v) => /°/.test(v))}" (degrees/minutes) are not read; use decimal degrees (52.52).`,
      );
    if (
      lat &&
      lon &&
      values(inline, lat).some((v) => Math.abs(v) > 90) &&
      values(inline, lon).every((v) => Math.abs(v) <= 90)
    )
      w.push("Latitude values above 90: lat and lon look swapped.");
  }
  return w;
}

// ---------------------------------------------------------------- color helpers

function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const lin = (c: number) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

/** CIE L* (0–100). */
/** "#abc" / "#aabbcc" → "#aabbcc"; anything else (palette index, named color, rgba) → undefined. */
export function fullHex(color: string): string | undefined {
  const c = color.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(c)) return c;
  if (/^#[0-9a-f]{3}$/.test(c)) return `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`;
  return undefined;
}

const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map(lin) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG 2 contrast ratio of two 6-digit hex colors (1 = same, 21 = black on white). */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Neutral colors: the three channels are within 12 of each other. */
export function isGrey(hex: string): boolean {
  const c = rgb(hex);
  return Math.max(...c) - Math.min(...c) <= 12;
}

/** Pure, fully saturated colors such as #ff0000, #00ff00, #ff00ff, #ffff00. */
export function isNeon(hex: string): boolean {
  const [r, g, b] = rgb(hex).map((v) => v / 255) as [number, number, number];
  const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
  // Only the pure primaries and their mixes; strong brand and party colors (#e3000f) are fine.
  return max >= 0.98 && min <= 0.02 && (max + min) / 2 >= 0.45;
}

export function lightness(hex: string): number {
  const [r, g, b] = rgb(hex).map(lin) as [number, number, number];
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
}

/** Brettel/Viénot-style simulation matrices (linear RGB). */
const SIM: Record<string, number[][]> = {
  deuteranopia: [
    [0.367, 0.861, -0.228],
    [0.28, 0.673, 0.047],
    [-0.012, 0.043, 0.969],
  ],
  protanopia: [
    [0.152, 1.053, -0.205],
    [0.115, 0.786, 0.099],
    [-0.004, -0.048, 1.052],
  ],
  tritanopia: [
    [1.256, -0.077, -0.179],
    [-0.078, 0.931, 0.148],
    [0.005, 0.691, 0.304],
  ],
};

function simulate(hex: string, m: number[][]): [number, number, number] {
  const c = rgb(hex).map(lin);
  return m.map((row) => Math.max(0, Math.min(1, row[0]! * c[0]! + row[1]! * c[1]! + row[2]! * c[2]!))) as [
    number,
    number,
    number,
  ];
}

/** First pair of distinct colors that become nearly identical under a color-vision deficiency. */
export function colorblindClash(colors: string[]): [string, string, string] | undefined {
  const uniq = [...new Set(colors.map((c) => c.toLowerCase()))].slice(0, 12);
  for (let i = 0; i < uniq.length; i++) {
    for (let j = i + 1; j < uniq.length; j++) {
      const a = uniq[i]!;
      const b = uniq[j]!;
      const normal = dist(rgb(a).map(lin) as never, rgb(b).map(lin) as never);
      if (normal < 0.15) continue; // already similar on purpose (shades)
      for (const [name, m] of Object.entries(SIM)) {
        if (dist(simulate(a, m), simulate(b, m)) < 0.06) return [a, b, name];
      }
    }
  }
  return undefined;
}

function dist(a: [number, number, number], b: [number, number, number]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}
