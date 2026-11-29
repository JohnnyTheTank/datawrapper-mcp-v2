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

Searchable, paginated ranking:

```json
"visualize": {"searchable": true, "pagination": {"enabled": true, "position": "bottom"}, "perPage": 15, "showRank": true}
```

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
Useful keys: `format` (numeral format; default `0,0` = integers — the server keeps your data's decimals automatically), `append`/`prepend`, `alignment`, `width`, `fixedWidth`, `showAsBar` (mini bars) with `barColor`, `barRangeMin/Max`, `heatmap: {enabled}`, `sparkline: {enabled, type: "line"|"column", color}`, `style: {bold, italic, color, background}`, `sortable`, `showOnMobile`/`showOnDesktop`, `borderLeft`.

Sparklines need several numeric columns in a row; Datawrapper draws them from the row's values across the columns you enable.

## Table-wide settings

`searchable`, `sortTable` + `sortBy` + `sortDirection`, `showRank`, `striped`, `compactMode`, `firstColumnIsSticky`, `mobileFallback` (card layout on phones), `markdown` (bold, links, images in cells), `header: {style: {bold, fontSize}}`, `pagination`, `perPage`, `rows: {"<index>": {style: {...}, sticky: true}}` for highlighting rows.

## Good tables

- Sort by the column that matters; put the key column first.
- Right-align numbers (default), same decimals within a column.
- Heatmap only one meaningful column or a block of comparable columns — not IDs or years.
- Hide low-value columns on mobile; keep ≤ 4 columns visible on phones.
- Long tables: search + pagination; highlight the reader's likely row with `rows`.
