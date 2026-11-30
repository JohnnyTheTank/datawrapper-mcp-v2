# Scatter plot (`d3-scatter-plot`)

Relationship/correlation between two numeric variables; bubbles add a third (size) and color a fourth.

**Data:** One row per point: label column, x numeric, y numeric, optional size (numeric) and color (text) columns.

```
Country,GDP per capita,Life expectancy,Population,Continent
Japan,39000,84,125,Asia
Nigeria,2100,53,218,Africa
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `color` | text | no | yes |
| `labels` | text, date, number | no | yes |
| `shape` | text | no | yes |
| `size` | number | no | yes |
| `x` | number, date | no | no |
| `y` | number, date | no | no |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `add-labels` | array | `[]` |  | Labels to always show: list of label values. |
| `auto-labels` | boolean | `true` |  | Automatically label some points. |
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `color-by-column` | boolean | `false` |  | Color bars by a category column (set axes.colors to the column). |
| `color-category` | object | `{"map":{},"palette":[],"categoryOrder":[],"categoryLabels":{}}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `custom-lines` | string | `""` |  | Scatter reference lines/areas, one per line: 'y=50', 'x=2000', 'x1,y1,x2,y2', 3+ points 'x1,y1,x2,y2,x3,y3' for an area, or 'y = 2*x + 1' (also sin/cos/tan; not on date axes). Style flags: '@color:#c71e1d @stroke:#333333 @opacity:0.5 @width:2 @dashed' (or @dotted). Prefer style.custom_lines. |
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `fixed-size` | number | `5` |  | Symbol size when no size column is set. |
| `fixed-symbol` | string | `"symbolCircle"` | `symbolCircle`, `symbolSquare`, `symbolDiamond`, `symbolTriangle`, `symbolCross`, `symbolStar`, `symbolWye` | Scatter: symbol shape when shape is 'fixed'. |
| `highlight-labeled` | boolean | `true` |  | Highlight labeled points. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `hover-highlight` | boolean | `true` |  | Scatter: fade other colors when hovering a color. |
| `max-size` | number | `10` |  | Maximum bubble size when sized by a column. |
| `opacity` | number | `1` |  | Scatter: symbol opacity (0–1). |
| `outlines` | boolean | `false` |  | Scatter: draw symbol outlines (color-outline). |
| `overlays` | array |  |  | Bar/column overlays: [{id, type: 'value' (one column, e.g. a target) \| 'range' (from/to columns, e.g. a confidence interval), from: '<column>', to: '<column>' (range only; value overlays use `to`), title, color, opacity (0–1), pattern: 'solid'\|'diagonal-up'\|'diagonal-down', labelDirectly, showInColorKey}]. Prefer style.overlays. |
| `plotHeightFixed` | number | `300` |  | Plot height in px when plotHeightMode = 'fixed'. |
| `plotHeightMode` | string | `"fixed"` | `fixed`, `ratio` | How the plot height is determined. |
| `plotHeightRatio` | number | `0.5` |  | Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide). |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `regression` | boolean | `false` |  | Draw a regression/trend line. Prefer style.trend_line. |
| `regression-method` | string | `"linear"` | `linear`, `polynomial-2`, `polynomial-3`, `exponential`, `logarithmic`, `power`, `custom` | Trend line method (enable with 'regression': true); 'custom' uses custom-line. |
| `responsive-symbol-size` | boolean | `false` |  | Smaller symbols on small screens. |
| `shape` | string | `"fixed"` | `fixed`, `dynamic` | Scatter: 'dynamic' shapes symbols by axes.shape (map in `symbol`). |
| `show-color-key` | boolean | `false` |  | Show a color legend (key) above the chart. |
| `size` | string | `"fixed"` | `fixed`, `dynamic` | Scatter: 'dynamic' sizes symbols by axes.size. |
| `stack-color-legend` | boolean | `false` |  | Stack legend items vertically instead of inline. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `tooltip` | object | `{"enabled":true,"title":"","body":"","sticky":false}` |  | Custom tooltip: {enabled, sticky, title: template, body: template, fields: {}}. Templates use {{ column_name }} with column names lower-cased and non-alphanumerics replaced by '_'. Supports FORMAT(), ROUND(), CONCAT(), IF(cond, a, b) or cond ? a : b, and HTML. Links and <details> need sticky: true. |
| `x-axis` | object | `{"log":false,"range":["",""],"ticks":[]}` |  | Scatter x axis: {range: [min, max], ticks: [], log: bool}. |
| `x-format` | string | `"auto"` | `auto`, `0`, `0%`, `YYYY`, `0,0.[00]` | X axis label format. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `x-grid-lines` | string | `"on"` | `on`, `off`, `just-labels`, `no-labels` | Scatter: x grid. |
| `x-pos` | string | `"bottom"` | `bottom`, `top`, `zero`, `off` | Scatter: x-axis position. |
| `y-axis` | object | `{"log":false,"range":["",""],"ticks":[]}` |  | Scatter y axis: {range: [min, max], ticks: [], log: bool}. |
| `y-format` | string | `"auto"` | `auto`, `0%`, `0` | Y axis label format. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `y-grid-lines` | string | `"on"` | `on`, `off`, `just-labels`, `no-labels` | Scatter: y grid. |
| `y-pos` | string | `"left"` | `left`, `zero`, `off` | Scatter: y-axis position. |
| `custom-line` | object | `{"pt-from":["",""],"pt-to":["",""],"unlimited":false}` |  | Custom trend line: {pt-from: [x, y], pt-to: [x, y], unlimited: bool}. |
| `chart-type-set` | boolean |  |  |  |
| `color-outline` | string | `"#fff"` | `#fff`, `#ffffff`, `#2e2e2e`, `#c71e1d` |  |
| `label-format` | string | `"auto"` | `auto` |  |
| `legend-offset-x` | number | `0` |  |  |
| `legend-offset-y` | number | `0` |  |  |
| `shape-size-version` | number | `1` |  |  |
| `show-size-legend` | boolean | `false` |  |  |
| `size-legend-label-format` | string | `"auto"` | `auto` |  |
| `size-legend-label-position` | string | `"right"` | `right` |  |
| `size-legend-position` | string | `"above"` | `above` |  |
| `size-legend-title-enabled` | boolean | `true` |  |  |
| `size-legend-title-position` | string | `"left"` | `left`, `above` |  |
| `size-legend-title-width` | number | `200` |  |  |
| `size-legend-type` | string | `"stacked"` | `stacked`, `nested` |  |
| `size-legend-values-setting` | string | `"auto"` | `auto`, `custom` |  |
| `symbol` | object | `{}` |  |  |
| `label-margin` | number |  |  |  |
| `text-annotations[]` | object |  |  |  |
| `range-annotations[]` | object |  |  |  |
| `size-legend-title` | string \| null | `null` |  |  |
| `size-legend-values` | array \| null | `null` |  |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 2500 public charts (2026-11-29)._
