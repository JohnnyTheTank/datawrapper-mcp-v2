---
name: tables
description: Build Datawrapper tables with heatmaps, mini bar charts, sparklines, flags, search, sorting and pagination. Use when readers need exact values or to look up their own row, or when data has many columns.
---

# Tables

`type: "tables"` turns any CSV into a responsive, searchable table. Tables are the right choice when readers **look things up** (their city, their school) or need exact numbers.

## Quick recipes

Heatmap (color cells by value):

```json
{
  "type": "tables",
  "data": { "csv": "Country,2022,2023,2024\nGermany,1.8,-0.3,0.2\nSpain,6.2,2.7,3.2" },
  "style": {
    "color_scale": { "colors": ["#d7191c", "#ffffbf", "#1a9641"] },
    "sort": "desc",
    "sort_by": "2024",
    "number_append": " %"
  }
}
```
`color_scale` turns the heatmap on for all numeric columns (limit with `style.number_columns`).

Mini bars, sparklines, flags, search and pagination:

```json
"style": {"table": {
  "bars": ["Population"],
  "sparklines": {"columns": ["2019", "2020", "2021", "2022"]},
  "flags": ["Country"],
  "hide_on_mobile": ["Notes"],
  "search": true, "per_page": 15
}}
```

- Sparklines: the listed columns merge into one tiny chart; they have no tooltips, so keep key values in their own columns. Two sparklines side by side need an empty spacer column (blank header) between them.
- Flags: cells like `:de: Germany` (ISO codes); `style.flags: "circle"` picks the style.
- Heatmap with values hidden in the cells: `style.table.heatmap: {hide_values: true, value_tooltips: true}`; add a legend title (`style.legend: {title: "…"}`).
- Markdown in cells (`**bold**`, `[link](url)`, `![img](url)`, `^small note^`, `~~~` line): `style.table.markdown: true` (detected automatically with a hint).
- Double header: leave header cells empty right of a group title (`Results,,` over `2022,2023`) and set `style.table.merge_empty_headers: true` — empty headers stay empty for tables.

Row and column styles (section headers, totals, separators):

```json
"style": {"table": {
  "rows": [
    {"row": "SPENDING", "bold": true, "background": "#f1f1f1", "color": "#555555", "size": 0.9},
    {"row": "Total", "pin": "bottom", "bold": true, "border_top": "2px"}
  ],
  "columns": {"Change": {"align": "center", "bold": true, "border_left": "2px"}, "Item": {"width": 0.4}}
}}
```
`row` is the first-column label (HTML ignored) or a 0-based index; `pin` keeps totals or headers at the top/bottom when readers sort or page.

Color cells by category (party colors, status, gains red / losses blue):

```json
{"style": {"table": {"cell_colors": {
  "Change": {"by": "Trend", "hide_by": true,
             "text": {"up": "#15607a", "down": "#c71e1d"},
             "background": {"up": "#d5eef7", "down": "#f9d6d5"}}}}}}
```

`by` names the column with the categories (it can be the colored column itself); `hide_by` hides it from readers — `hide_columns` would remove it from the data and the colors with it. Pastel backgrounds keep the text readable; bright colors suit colored text.

## Per-column settings: `visualize.columns`

Keyed by column name:

```json
"visualize": {"columns": {
  "Population": {"showAsBar": true, "barColor": 0, "format": "0,0", "append": " m"},
  "Trend":      {"sparkline": {"enabled": true, "type": "line"}},
  "Country":    {"flagStyle": "4x3", "replaceFlags": true},
  "Notes":      {"showOnMobile": false}
}}
```
Useful keys: `format` (numeral format; default `0,0` = integers — the server keeps your data's decimals automatically), `append`/`prepend`, `alignment`, `width` (share 0–1), `fixedWidth`, `minWidth` (px — set it for bar and sparkline columns), `showAsBar` (mini bars) with `barColor`, `barStyle: "slim"`, `barRangeMin/Max`, `heatmap: {enabled}`, `sparkline: {enabled, type: "line"|"columns", color}`, `style: {bold, italic, color, background}`, `sortable` (false = no sort arrow), `showOnMobile`/`showOnDesktop`, `borderLeft`.

## Table-wide settings

`searchable` (exact matches; link to a pre-filled search with `?search=Berlin`), `sortTable` + `sortBy` + `sortDirection`, `showRank`, `striped`, `compactMode`, `firstColumnIsSticky`, `mobileFallback` (card layout below 450 px), `markdown`, `mergeEmptyCells`, `header: {style: {bold, fontSize}}`, `pagination`, `perPage`, `rows: {"row-0": {style: {bold: true, background: "#f1f1f1"}, moveTo: "bottom", moveRow: true, borderBottom: "1px"}}` for styled or pinned rows (`style.table.rows` and `style.highlight` write this for you; `moveTo` needs `moveRow: true`).

Custom sort order: write `display text@@sortkey` in a cell (`Low@@1`, `**300** (12 %)@@300`, `Today@@2021-03-04`) — readers see the text, sorting (and heatmaps) use the key.

Live-updating sparklines/heatmaps: add placeholder date columns filled with 0 so they are typed as numbers; header names must match the live data exactly.

## Good tables

- Sort by the column that matters; put the key column first.
- Right-align numbers (default), same decimals within a column.
- Heatmap only one meaningful column or a block of comparable columns — not IDs or years.
- Hide low-value columns on mobile; keep ≤ 4 columns visible on phones.
- Long tables: search + pagination; highlight the reader's likely row with `rows`.
- Wide tables (many columns): light row stripes or a heatmap help the eye stay in the row. Colored cells: pastel backgrounds with dark text; saturated colors only for text or small marks.
- One color gradient across comparable columns (same unit) so colors compare; separate gradients per column only when units differ — and say so.
- Sparklines each have their own scale unless `rangeMin`/`rangeMax` are set in `visualize.columns` — shapes compare, heights do not. Add first/last or change columns for the numbers.
- An explanatory column ("What it means") can do more than a second number column.
