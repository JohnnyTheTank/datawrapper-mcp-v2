---
name: building-charts
description: How to build and refine Datawrapper charts with this server's create_chart/update_chart tools — data shapes per chart type, the style field, metadata merge rules and the review loop. Use whenever creating or editing a chart.
---

# Building charts

## The loop

1. **Prepare data** — tidy, one header row, readable column names (headers become labels and legend entries). Aggregate to ≤ 10,000 rows. Rates instead of totals where comparisons need it.
2. **create_chart in one call** — type, data, `title` (the finding), `intro` (what is shown, unit), `source_name`/`source_url`, `alt_text`, `style`, `annotations`. Validation runs before any API call, so errors cost nothing.
3. **Look at the preview** — the tool returns a PNG. Check: labels readable? colors meaningful? axis sensible? annotation placement? Fix with `update_chart` on the **same chart_id** (never create duplicates).
4. **Hand over** — give the editor URL; `open_in_editor` creates a one-time login link for manual fine-tuning.
5. **Publish only when asked** — `publish_chart` needs the user's confirmation and returns embed codes.

## Data shapes (first column = labels/x axis)

| Type                                     | Shape                                                    |
| ---------------------------------------- | -------------------------------------------------------- |
| bars, columns, pies, donuts              | label column + one number column                         |
| grouped/stacked bars & columns, dot plot | label column + one number column per series              |
| lines, area                              | x column (dates or numbers) + one number column per line |
| range/arrow plot                         | label + start + end                                      |
| scatter                                  | label, x, y (+ size, + color)                            |
| choropleth                               | region key (name/code) + value                           |
| symbol map                               | lat + lon (+ value, label)                               |
| table                                    | anything                                                 |

Dates: ISO (`2024-03-01`), years (`2024`), months (`2024-03`, `2024 3`), quarters (`2024 Q1`), ISO weeks (`2024-W12`) all work. Day dates like `30/11/2024`, `11-30-2024` or `30.11.24` are converted to ISO when the order is clear; `3/4/2024` is ambiguous — use ISO. Month/day without a year does not parse: add any year and format the axis (`x_format: "MMM D"`).

### Prepare data (Datawrapper's checklist)

- Nothing above the header row; one header row; no merged cells. A title row or a second header row is detected and reported.
- Numbers are converted for you: thousands separators (`1,234`, `1.234`, `38 394 105`, `1'234`), currency and units in cells (`$1,200`, `12 %`, `5 kg` → number + `number_prepend`/`number_append`), footnote markers (`28.4†`, `1,303[1]`; explain them in `notes`). A column stays numeric when ≥ 90 % of its cells are numbers; the rest (`n/a`, `k.A.`, `..`) becomes empty.
- 4-digit integers in value columns (prices, counts) stay numbers; only the first column or a column named like a date is read as years. Override with `column_types: {"Code": "text"}`.
- **Wide format**: one column per series. Long data (Year, Country, Value) is detected; pivot it with `data.pivot: {index: "Year", columns: "Country", values: "Value"}`. A table with years as column headers is transposed automatically for line charts.
- Upload only the columns the chart needs, or keep extra columns for tooltips and hide them with `hide_columns`.
- Data "in thousands"/"in millions": multiply to full values and abbreviate with `0.0a`, rather than leaving the unit implied.
- Size: column charts draw at most 300 time periods / 100 categories (the rest is cut off); line charts stay fast below ~1,000 points.

`describe_chart_type(type)` shows the column roles, an example and the options for any type.

Live data: `data.external_url` (a public CSV; Google Sheets links are turned into their CSV export, GitHub file pages into the raw file) makes Datawrapper fetch the data itself: every minute for 24 h after publishing, then hourly until 30 days after the last publish, then it stops (republishing restarts the clock). `data.google_sheet` only refreshes when the chart is opened in the editor — use `external_url` for live charts. Add `data.external_metadata_url` (a public JSON with `title`, `describe.intro`, `annotate.notes`, `describe.source-name`, `describe.source-url`, `describe.aria-description`) to update texts live; its values override what is set on the chart. Derived values for live data: `computed_columns: [{name: "Density", formula: "population / area"}]` (column keys lower-cased, `_` for other characters; `IF()`, `ROUND()`, aggregates like `population__sum`). JSON data must be converted to CSV first.

## The `style` field (preferred)

Intent-level settings, mapped to the right option for each chart type:

- `sort: "desc"` — bars, ranges, slices, table rows
- `highlight: ["Germany"]` — keeps these series/categories in color, greys the rest
- `series_colors: {"Renewables": "#09bb9f"}` — explicit colors (column names or category values)
- `number_format: "0.0"`, `number_append: " %"`, `number_prepend: "$"`, `number_divisor: 6` (millions)
- `y_range: [0, null]` — start at zero (always for bars/columns; optional for lines)
- `value_labels: true | "hover"`, `legend: true`, `grid: "off"`, `log_scale: true`
- lines: `line_width`, `line_symbols: "last"`, `interpolation: "curved"`/`"step-after"`, `series_styles: {"Forecast": {dash: "dashed"}}`, `area_fills`, `band: {lower, upper}`
- bars/columns: `group_by`, `color_by`, `overlays` (targets, error ranges), `totals` (stacked), `value_label_position`, `label_position: "above"` (long labels), `bar_thickness`, `mirror` (population pyramid)
- small multiples: `panels: {per_row: 3, per_row_mobile: 2}`, `sort`, `independent_scales`
- scatter: `trend_line`, `custom_lines` (y = x, quadrants), `symbols`, `labels: {always: [...]}`, `axis_position`
- scatter extras: `size_legend: {title, layout: "nested", values: [100, 500, 1000], format: "0a", label_position: "below"}`; custom areas take `stroke` for their outline. Lines: `series_styles: {A: {value_labels: {max: 3, last_outside: true}, symbol_style: "hollow", symbol_size: 6}}` labels the first, the last and up to `max` values in between.
- pies/donuts: `group_slices`, `center_label`, `slice_labels`, `as_percent`
- tables: `table: {bars, sparklines, flags, hide_on_mobile, per_page, search, markdown}`
- maps/tables: `color_scale: {colors: ["#fee8c8","#e34a33"], mode: "steps", steps: 5, breaks: "quantiles"}`
- `tooltip: {title: "{{ country }}", body: "{{ rate }} %"}` (maps, scatter)
- `dark_mode: "auto"`, `footer_buttons: ["get-the-data", "download-image"]`

Anything else: `visualize: {...}` with raw Datawrapper keys (validated; unknown keys pass through with a warning). Raw keys per type: `get_guide('building-charts', 'references/types/<type>.md')`.

## Merge rules (important for update_chart)

Datawrapper PATCH is a JSON merge patch:

- objects merge key by key,
- **arrays replace** the whole array (annotations, ranges, highlighted series),
- `null` deletes a key → use `unset: ["visualize.custom-range-y"]`.

The server handles annotations for you: `annotations` are **appended** to existing ones unless `annotation_mode: "replace"`. Use `dry_run: true` to see the exact diff before saving.

## Writing

- **Title** states the finding with a verb: "Rents rose fastest in Leipzig", not "Rents 2015–2024". One or two lines on a phone (about 60–80 characters); the rest goes to the intro.
- **Intro**: what is shown, unit, time frame. One or two sentences. Say what is easy to miss: "selected countries", the last data year, an axis that does not start at zero, panels with their own scales.
- **Where text goes**: what the chart already shows, said again where it happens → annotation. Additional facts → intro. How it was measured → notes. Units belong in the number format (`number_append`), not only in the title.
- **Notes**: definitions, methodology, data gaps.
- **Source** always. **Alt text** always (see accessibility-and-publishing).
- Rename columns before upload: `gdp_pc_ppp` → `GDP per capita (PPP)`.

## Recipes

- **Confidence band**: columns `Low`/`High` + `style.band: {lower: "Low", upper: "High"}` (fill, bound lines hidden).
- **Forecast**: split the series into `Actual` and `Forecast` columns sharing the last real value; `series_styles: {Forecast: {dash: "dashed"}}`; a striped range annotation (`pattern: "diagonal-up"`) marks the period.
- **Error bars / targets on bars or columns**: `style.overlays: [{type: "range", from: "Low", to: "High"}, {type: "value", column: "Target"}]`.
- **Dots only**: `series_styles: {X: {width: "invisible", symbols: "every"}}` (many measurements, rolling average as a line).
- **Population pyramid**: `d3-bars-split` + `mirror: true`, `number_format: "|0|"` hides the minus sign.
- **Gains vs. losses on bars**: bar charts have no negative color — add a `Direction` column and `color_by: "Direction"`, or use a column chart with `negative_color`.
- **Ridgeline (joy plot)**: distributions over many years or groups on a line chart — one value column per ridge, first column on top, `style.ridgeline: {overlap: 0.5, color: "#c2185b"}` (+ `interpolation: "step-after"` for binned data). The server lifts each series onto its own baseline, fills it, names the ridges with text annotations and hides the y axis and tooltips. Keep it to ~12 ridges of ~300 points; more can time out Datawrapper's renderer.
- **Durations** (race or travel times) as `h:mm:ss` cells are uploaded as seconds and shown as `2:21:33` (number format `00:00:00`) on axes, bar labels and tooltips; ticks fall on whole minutes.
- **Times of day**: a line chart over one day (`2025-01-01 06:00` …) gets an hour axis (`H:mm`); annotations keep the time.
- **Calendar / strip of days**: scatter plot with a date `x`, the value as `y` and a category column as `color` (weekday, holiday) — every day is a dot; `trend_line: "quadratic"` shows the seasonal curve.
- **Strip plot (distribution per group)**: scatter with the value as `x` and the group as a number `y` (1, 2, 3) plus a small random offset you add to the data (±0.25) so dots do not hide each other; `color` = group column. `axis_position: {y: "off"}`, `grid: "labels"` (keeps the x labels; `"off"` removes them too), `y_range: [0.4, groups + 0.6]`, group names as text annotations (`x` left of the data, `align: "mr"`) with an `x_range` that leaves room for them. A short vertical `custom_lines` segment per group marks the median.
- **Lollipop**: scatter with the value as `x` and the row number as `y`; one `custom_lines` entry per row `{points: [[0, row], [value, row]]}`, labels as text annotations right of the dot (`dx: 12, align: "ml"`), `axis_position: {y: "off"}`, `grid: "labels"`, and an `x_range` about 40 % beyond the largest value so the labels fit. Sorted bars say the same with less work — use this when the dot position matters more than the bar length.
- **Missing data**: empty cells leave gaps in lines; `step-after` interpolation or symbols show where real data points are. Connecting gaps suggests data that does not exist — except when series just have different intervals (yearly next to monthly values): `connect_gaps: true`, or per series `series_styles: {Yearly: {connect_gaps: true, symbols: "every"}}`; lines without it keep their gaps.
- **Reference line in every panel** (small multiples): `multiple-lines` + `panels: {repeat: [{column: "Total", dash: "dotted"}]}` draws the total/average grey in each panel and drops its own panel; `panels.hide: [...]` removes panels, `panels.titles: {DE: "Germany<br>−18 %"}` renames them.
- **Recurring chart** (weekly numbers, monthly report): `copy_chart` the last edition (or a template chart kept in a folder), then `update_chart` with only the new data, title, annotations and alt text — style, colors and sizes stay identical.
- **Series of charts** (one per region or party): build and check one prototype, then `copy_chart` it per item and change only data/`highlight`/title; keep one color per entity across all of them.
- **Translation**: `copy_chart`, set `language` (number and date formats follow), translate title, intro, notes, annotations, tooltips and alt text — nothing else.

## Writing extras

- Several sources: put them as `<a href>` links in `notes`; bylines take no links.
- `language` sets separators, month names, the locale's currency and footer words — use the publication's locale. Right-to-left locales (`ar-AE`, `he-IL`, `fa-IR` …) flip the layout — axes, bars, tables, alignment — on their own; leave the data and column order as they are. A custom theme may be needed for the fonts.
- "Tabs" between charts: links in the intro, `<a target="_self" href="https://datawrapper.dwcdn.net/<id>/">2023</a>` (styled with inline CSS); tables accept `?search=` links.
- `<details><summary>Methodology</summary>…</details>` in intro or notes hides long text.
- Footnote markers: Unicode ¹ ² ³ † (not `<sup>`, which breaks SVG/PDF export).
- No axis titles in Datawrapper: put the unit in the intro, in `number_append` or in a text annotation at the top tick.

## Colors

- **Categories**: different hues, about 7 at most — beyond that color the 1–3 that matter, group the rest as "Other", or use small multiples. Sub-categories: shades of their parent's hue.
- **Grey** is for context and for "Other", "No data", "Don't know" — not for a regular category. To de-emphasize, use a lighter, less saturated version of the same hue rather than a new one.
- **Even weight**: categorical colors of similar lightness and saturation look equally important; no pure or neon colors (`#ff0000`), slightly muted ones read better. Values that rise: one hue from light to dark.
- **Same thing, same color** in every chart of a story (party, country, product).
- **Meaning**: red/green read as bad/good; avoid them for neutral categories and never as the only difference (color blindness). No pink/blue default for women/men, no skin-tone or stereotype colors for groups of people, no alarm red for deaths or illness.
- **Explain colors where the data is**: direct labels over a legend; the category word in the title or an annotation can carry its color (darker than the fill; blue text looks like a link).

## Common pitfalls

- Line labels come from CSV headers — rename columns first.
- Bars/columns must start at zero (Datawrapper ignores a higher minimum); lines need not.
- Pies: ≤ 5 slices that add up to one whole; `group_slices` merges the rest. Election donuts show every party in seating order (row order).
- Too many colors: use one accent (`highlight`) + grey. See "Colors" below.
- Grouped/stacked column charts are transposed automatically so the first column is the x axis.
- Tables default to integer formatting; the server keeps your data's decimals.
- Updating a published chart does not change the public version until `publish_chart` is called again.
