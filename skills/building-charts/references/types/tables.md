# Table (`tables`)

Exact values, many columns, look-ups, searchable lists; heatmaps, mini bars and sparklines inside cells.

**Data:** Any table with a header row. Each column becomes a table column.

```
Country,Capital,Population
France,Paris,68
Italy,Rome,59
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `columns` | text, date, number | yes | no |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `pagination` | object | `{"enabled":true,"position":"top"}` |  | {enabled, position: 'top'\|'bottom'}. |
| `perPage` | number | `20` |  | Rows per page when pagination is enabled. |
| `searchable` | boolean | `false` |  | Show a search box above the table. |
| `sortTable` | boolean | `false` |  | Sort the table initially by sortBy. |
| `striped` | boolean | `false` |  | Zebra-striped rows. |
| `columns` | object | `{}` |  | Per-column table settings keyed by column name: {'<col>': {align, width, fixedWidth, format (number format), showAsBar (mini bar), barColor, barRangeMin/Max, heatmap (bool), sparkline: {enabled, type, color}, flagStyle, append, prepend, style: {bold, italic, color, background, fontSize}, sortable, compactMode, hideOnMobile, title, borderLeft}}. |
| `firstColumnIsSticky` | boolean | `false` |  | Keep the first column visible when scrolling horizontally. |
| `header` | object | `{"style":{"bold":true,"italic":false,"fontSize":1.1},"borderTop":"n…` |  | Header styling: {style: {bold, italic, fontSize, color, background}, borderTop, borderBottom}. |
| `heatmap` | object | `{"map":{},"mode":"continuous","stops":"equidistant","interpolation"…` |  | Table heatmap color scale (same structure as colorscale); enable per column with columns['<col>'].heatmap = true. |
| `legend` | object | `{"enabled":false,"reverse":false,"interactive":false,"titleEnabled"…` |  | Heatmap legend for tables. |
| `markdown` | boolean | `false` |  | Render markdown (bold, links, images) in cells. |
| `mobileFallback` | boolean | `false` |  | Show a stacked card layout on mobile. |
| `range-annotations` | array |  |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `rows` | object | `{}` |  | Per-row styling keyed by row index: {'<index>': {style: {bold, color, background}, sticky, borderBottom}}. |
| `showRank` | boolean | `false` |  | Show a rank number column. |
| `sortDirection` | string | `"desc"` | `asc`, `desc` | Initial sort direction. |
| `text-annotations` | array |  |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `compactMode` | boolean | `false` |  | Reduce row height. |
| `sortBy` | string |  |  | Column name to sort by initially. |
| `firstRowIsHeader` | boolean | `false` |  |  |
| `mergeEmptyCells` | boolean | `false` |  |  |
| `overlays` | array |  |  |  |
| `showHeader` | boolean | `true` |  |  |
| `chart-type-set` | boolean |  |  |  |
| `noHeader` | boolean | `false` |  |  |
| `label-margin` | number |  |  |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 3000 public charts (2026-11-29)._
