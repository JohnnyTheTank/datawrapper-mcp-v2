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
| `custom-lines` | string | `""` |  | Reference lines, one per line: 'x1,y1,x2,y2' (e.g. '0,0,100,100' for a diagonal). |
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `fixed-size` | number | `5` |  | Symbol size when no size column is set. |
| `highlight-labeled` | boolean | `true` |  | Highlight labeled points. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `max-size` | number | `10` |  | Maximum bubble size when sized by a column. |
| `plotHeightFixed` | number | `300` |  | Plot height in px when plotHeightMode = 'fixed'. |
| `plotHeightMode` | string | `"fixed"` | `fixed`, `ratio` | How the plot height is determined. |
| `plotHeightRatio` | number | `0.5` |  | Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide). |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `regression` | boolean | `false` |  | Draw a regression/trend line. |
| `regression-method` | string | `"linear"` | `linear`, `quadratic`, `cubic`, `exponential`, `logarithmic`, `power` | Trend line method (enable with 'regression': true). |
| `show-color-key` | boolean | `false` |  | Show a color legend (key) above the chart. |
| `stack-color-legend` | boolean | `false` |  | Stack legend items vertically instead of inline. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `tooltip` | object | `{"enabled":true,"title":"","body":"","sticky":false}` |  | Custom tooltip: {enabled, sticky, title: template, body: template, fields: {}}. Templates use {{ column_name }} with column names lower-cased and non-alphanumerics replaced by '_'. Supports FORMAT(), ROUND(), IF() and HTML. |
| `x-format` | string | `"auto"` | `auto`, `0`, `0%`, `YYYY`, `0,0.[00]` | X axis label format. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `y-format` | string | `"auto"` | `auto`, `0%`, `0` | Y axis label format. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `chart-type-set` | boolean |  |  |  |
| `color-outline` | string | `"#fff"` | `#fff`, `#ffffff`, `#2e2e2e`, `#c71e1d` |  |
| `fixed-symbol` | string | `"symbolCircle"` | `symbolCircle`, `symbolDiamond`, `symbolSquare` |  |
| `hover-highlight` | boolean | `true` |  |  |
| `label-format` | string | `"auto"` | `auto`, `YYYY` |  |
| `legend-offset-x` | number | `0` |  |  |
| `legend-offset-y` | number | `0` |  |  |
| `opacity` | number | `1` |  |  |
| `outlines` | boolean | `false` |  |  |
| `overlays` | array |  |  |  |
| `responsive-symbol-size` | boolean | `false` |  |  |
| `shape` | string | `"fixed"` | `fixed`, `dynamic` |  |
| `shape-size-version` | number | `1` |  |  |
| `show-size-legend` | boolean | `false` |  |  |
| `size` | string | `"fixed"` | `fixed`, `dynamic` |  |
| `size-legend-label-format` | string | `"auto"` | `auto` |  |
| `size-legend-label-position` | string | `"right"` | `right`, `below` |  |
| `size-legend-position` | string | `"above"` | `above`, `inside-right-top` |  |
| `size-legend-title-enabled` | boolean | `true` |  |  |
| `size-legend-title-position` | string | `"left"` | `left`, `above` |  |
| `size-legend-title-width` | number | `200` |  |  |
| `size-legend-type` | string | `"stacked"` | `stacked`, `nested` |  |
| `size-legend-values-setting` | string | `"auto"` | `auto`, `custom` |  |
| `symbol` | object | `{}` |  |  |
| `x-axis` | object | `{"log":false,"range":["",""],"ticks":[]}` |  |  |
| `x-grid-lines` | string | `"on"` | `on`, `off`, `just-labels`, `no-labels` |  |
| `x-pos` | string | `"bottom"` | `bottom`, `off`, `zero`, `top` |  |
| `y-axis` | object | `{"log":false,"range":["",""],"ticks":[]}` |  |  |
| `y-grid-lines` | string | `"on"` | `on`, `off`, `just-labels`, `no-labels` |  |
| `y-pos` | string | `"left"` | `left`, `off`, `zero` |  |
| `label-margin` | number |  |  |  |
| `custom-line` | object | `{"pt-from":["",""],"pt-to":["",""],"unlimited":false}` |  |  |
| `size-legend-title` | string \| null | `null` |  |  |
| `custom-colors` |  |  |  |  |
| `size-legend-values` | null | `null` |  |  |

_Generated from Datawrapper's defaultMetadata and 3000 public charts (2026-11-29)._
