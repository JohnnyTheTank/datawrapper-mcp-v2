---
name: building-charts
description: How to build and refine Datawrapper charts with this server's create_chart/update_chart tools — data shapes per chart type, the style field, metadata merge rules and the review loop. Use whenever creating or editing a chart.
---

# Building charts

## The loop

1. **Prepare data** — tidy, one header row, readable column names (headers become labels and legend entries). Aggregate to ≤ 10,000 rows. Rates instead of totals where comparisons need it.
2. **create_chart in one call** — type, data, `title` (the finding), `intro` (what is shown, unit), `source_name`/`source_url`, `alt_text`, `style`, `annotations`. Validation runs before any API call, so errors cost nothing.
3. **Look at the preview** — the tool returns a PNG. Check: labels readable? colors meaningful? axis sensible? annotation placement? Fix with `update_chart` on the **same chart_id** (never create duplicates).
4. **Hand over** — give the editor URL; `open_in_editor` creates a one-time login link for manual fine-tuning when the user asks for one.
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
- small multiples: `panels: {per_row: 3, per_row_mobile: 2}`, `sort`, `independent_scales` (`{extend_to_zero: true}` for lines); several lines per panel (`multiple-lines` with grouped data `Date,Panel,A,B`): also `area_fills`, `band`, `panels: {sort_series, formats}` (recipe in references/recipes.md)
- scatter: `trend_line`, `custom_lines` (y = x, quadrants), `symbols`, `labels: {always: [...]}`, `axis_position`
- scatter extras: `size_legend: {title, layout: "nested", values: [100, 500, 1000], format: "0a", label_position: "below"}`; custom areas take `stroke` for their outline. Lines: `series_styles: {A: {value_labels: {max: 3, last_outside: true}, symbol_style: "hollow", symbol_size: 6}}` labels the first, the last and up to `max` values in between.
- pies/donuts: `group_slices` (`color` for the "Other" slice), `center_label`, `slice_labels`, `as_percent`; election donuts: `majority_line`, `semicircle`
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

Step-by-step settings for these are in `get_guide('building-charts', 'references/recipes.md')` — read it before building one of them:

- **Confidence band** — `style.band`
- **Forecast** — dashed continuation of a line
- **Error bars / targets on bars or columns** — `style.overlays`
- **Dots only** — invisible line + symbols
- **Population pyramid** — mirrored split bars
- **Gains vs. losses on bars** — color by direction
- **Ridgeline (joy plot)** — `style.ridgeline`
- **Durations** — h:mm:ss cells
- **Times of day** — hour axis
- **Calendar / strip of days** — scatter over dates
- **Strip plot (distribution per group)** — scatter with jitter
- **Lollipop** — scatter + `custom_lines`
- **Missing data** — gaps, `connect_gaps`
- **Reference line in every panel** — `panels.repeat`
- **Recurring chart** — `copy_chart` + new data
- **Series of charts** — one prototype, N copies
- **Translation** — `copy_chart` + `language`

## Writing extras

- Several sources: put them as `<a href>` links in `notes`; bylines take no links.
- `language` sets separators, month names, the locale's currency and footer words — use the publication's locale. Right-to-left locales (`ar-AE`, `he-IL`, `fa-IR` …) flip the layout — axes, bars, tables, alignment — on their own; leave the data and column order as they are. A custom theme may be needed for the fonts.
- "Tabs" between charts: links in the intro, `<a target="_self" href="https://datawrapper.dwcdn.net/<id>/">2023</a>` (styled with inline CSS); tables accept `?search=` links.
- `<details><summary>Methodology</summary>…</details>` in intro or notes hides long text.
- Footnote markers: Unicode ¹ ² ³ † (not `<sup>`, which breaks SVG/PDF export).
- No axis titles in Datawrapper: put the unit in the intro, in `number_append` or in a text annotation at the top tick.

## Colors

One accent plus grey is the safe default (`highlight`). Choosing several colors — categories, "Other"/no data, sensitive topics (gender, groups of people, deaths), color keys: `get_guide('building-charts', 'references/colors.md')`. In short: at most ~7 hues, grey only for context and "Other", no pure colors like `#ff0000`, the same color for the same thing in every chart.

## Common pitfalls

- Line labels come from CSV headers — rename columns first.
- Bars/columns must start at zero (Datawrapper ignores a higher minimum); lines need not.
- Pies: ≤ 5 slices that add up to one whole; `group_slices` merges the rest. Election donuts show every party in seating order (row order).
- Too many colors: use one accent (`highlight`) + grey. See "Colors" above.
- Grouped/stacked column charts are transposed automatically so the first column is the x axis.
- Tables default to integer formatting; the server keeps your data's decimals.
- Updating a published chart does not change the public version until `publish_chart` is called again.
