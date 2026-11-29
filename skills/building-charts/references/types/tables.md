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
| `custom-area-fills` | array |  |  | Fill the area between two lines (or a line and the zero line): [{from: '<column>', to: '<column>' \| '--zero-baseline--', color, opacity (0–1), useMixedColors, colorNegative, interpolation}]. |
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
| `x-grid` | string |  | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `base-color` | number \| string |  |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `y-grid` | string |  | `on`, `off`, `ticks` | Horizontal grid lines. |
| `y-grid-labels` | string |  | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `color-category` | object |  |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `connector-lines` | boolean |  |  | Draw connector lines from line ends to their labels. |
| `custom-range-x` | array |  |  | X axis range as [min, max]; '' for automatic. |
| `custom-range-y` | array |  |  | Y axis range as [min, max]; use '' for automatic, e.g. [0, ''] to start at zero. |
| `custom-ticks-x` | string |  |  | Comma-separated explicit x ticks (numbers or dates). Empty = automatic. |
| `custom-ticks-y` | string |  |  | Comma-separated explicit y ticks, e.g. '0,25,50,75,100'. Empty = automatic. |
| `interpolation` | string |  | `linear`, `monotone-x`, `step`, `step-after`, `step-before`, `cardinal`, `natural` | Line curve. |
| `label-colors` | boolean |  |  | Color line/direct labels like their series. |
| `lines` | object |  |  | Per-line styling keyed by column name: {'<column>': {width: 'style0'(2px)\|'style1'(3px)\|'style2'(4px)\|'style3'(1px)\|'invisible', dash: 'style1'\|'style2'\|'style3', interpolation, symbols: {enabled, shape, style, on: 'every'\|'last'\|'first', size}, valueLabels: {enabled, first, last}, directLabel, colorKey}}. |
| `plotHeightFixed` | number |  |  | Plot height in px when plotHeightMode = 'fixed'. |
| `plotHeightMode` | string |  | `fixed`, `ratio` | How the plot height is determined. |
| `plotHeightRatio` | number |  |  | Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide). |
| `scale-y` | string |  | `linear`, `log` | Y axis scale. |
| `show-tooltips` | boolean |  |  | Show tooltips on hover. |
| `value-label-colors` | boolean |  |  | Color value labels like their series. |
| `x-grid-format` | string |  | `auto` | X axis label format ('auto' or format string). numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `y-grid-format` | string |  | `auto` | Y axis label format ('auto' or numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.) |
| `y-grid-label-align` | string |  | `left`, `right` | Alignment of y axis labels. |
| `y-grid-subdivide` | boolean |  |  | Allow intermediate grid lines between ticks. |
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
