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

Dates: ISO (`2024-03-01`), years (`2024`), months (`2024-03`), quarters (`2024 Q1`) all work. German number formats (`1.234,5`) are converted automatically.

`describe_chart_type(type)` shows the column roles, an example and the options for any type.

Live data: `data.external_url` (a public CSV) makes Datawrapper fetch the data itself, so published charts update without republishing. Add `data.external_metadata_url` (a public JSON such as `{"title": "…", "describe": {"intro": "…"}}`) to update texts live too; its values override what is set on the chart.

## The `style` field (preferred)

Intent-level settings, mapped to the right option for each chart type:

- `sort: "desc"` — bars, ranges, slices, table rows
- `highlight: ["Germany"]` — keeps these series/categories in color, greys the rest
- `series_colors: {"Renewables": "#09bb9f"}` — explicit colors (column names or category values)
- `number_format: "0.0"`, `number_append: " %"`, `number_prepend: "$"`, `number_divisor: 6` (millions)
- `y_range: [0, null]` — start at zero (always for bars/columns; optional for lines)
- `value_labels: true | "hover"`, `legend: true`, `grid: "off"`, `log_scale: true`
- lines: `line_width`, `line_symbols: "last"`, `interpolation: "curved"`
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

- **Title** states the finding: "Rents rose fastest in Leipzig", not "Rents 2015–2024".
- **Intro**: what is shown, unit, time frame. One or two sentences.
- **Notes**: definitions, methodology, data gaps.
- **Source** always. **Alt text** always (see accessibility-and-publishing).
- Rename columns before upload: `gdp_pc_ppp` → `GDP per capita (PPP)`.

## Common pitfalls

- Line labels come from CSV headers — rename columns first.
- Bars/columns must start at zero; lines need not.
- Too many colors: use one accent (`highlight`) + grey.
- Grouped/stacked column charts are transposed automatically so the first column is the x axis.
- Tables default to integer formatting; the server keeps your data's decimals.
- Updating a published chart does not change the public version until `publish_chart` is called again.
