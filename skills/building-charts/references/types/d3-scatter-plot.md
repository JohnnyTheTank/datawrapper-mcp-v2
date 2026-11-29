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
| `custom-area-fills` | array |  |  | Fill the area between two lines (or a line and the zero line): [{from: '<column>', to: '<column>' \| '--zero-baseline--', color, opacity (0–1), useMixedColors, colorNegative, interpolation}]. |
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
| `x-grid` | string |  | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `y-grid` | string |  | `on`, `off`, `ticks` | Horizontal grid lines. |
| `interpolation` | string |  | `linear`, `monotone-x`, `step`, `step-after`, `step-before`, `cardinal`, `natural` | Line curve. |
| `scale-y` | string |  | `linear`, `log` | Y axis scale. |
| `y-grid-format` | string |  | `auto` | Y axis label format ('auto' or numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.) |
| `y-grid-labels` | string |  | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `y-grid-subdivide` | boolean |  |  | Allow intermediate grid lines between ticks. |
| `custom-range-x` | array |  |  | X axis range as [min, max]; '' for automatic. |
| `custom-range-y` | array |  |  | Y axis range as [min, max]; use '' for automatic, e.g. [0, ''] to start at zero. |
| `custom-ticks-x` | string |  |  | Comma-separated explicit x ticks (numbers or dates). Empty = automatic. |
| `custom-ticks-y` | string |  |  | Comma-separated explicit y ticks, e.g. '0,25,50,75,100'. Empty = automatic. |
| `label-colors` | boolean |  |  | Color line/direct labels like their series. |
| `lines` | object |  |  | Per-line styling keyed by column name: {'<column>': {width: 'style0'(2px)\|'style1'(3px)\|'style2'(4px)\|'style3'(1px)\|'invisible', dash: 'style1'\|'style2'\|'style3', interpolation, symbols: {enabled, shape, style, on: 'every'\|'last'\|'first', size}, valueLabels: {enabled, first, last}, directLabel, colorKey}}. |
| `show-tooltips` | boolean |  |  | Show tooltips on hover. |
| `x-grid-format` | string |  | `auto` | X axis label format ('auto' or format string). numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `y-grid-label-align` | string |  | `left`, `right` | Alignment of y axis labels. |
| `connector-lines` | boolean |  |  | Draw connector lines from line ends to their labels. |
| `value-label-colors` | boolean |  |  | Color value labels like their series. |
| `reverse-order` | boolean |  |  | Reverse the order of bars/rows. |
| `value-label-format` | string |  | `0,0.[00]` | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `custom-grid-lines` | string |  |  | Comma-separated values where vertical grid lines are drawn. |
| `custom-range` | array |  |  | Value axis range [min, max] for bar charts; '' = auto. |
| `group-by-column` | boolean |  |  | Group bars by a column (set axes.groups). |
| `label-alignment` | string |  | `left`, `right` | Category label alignment. |
| `range-extent` | string |  | `nice`, `custom`, `data` | Axis extent. |
| `replace-flags` | object |  |  | Replace country names/codes in labels with flag icons: {enabled: bool, style: '4x3'\|'1x1'\|'circle'}. |
| `rules` | boolean |  |  | Draw separator rules between bars. |
| `show-group-labels` | boolean |  |  | Show group headings when bars are grouped. |
| `show-value-labels` | boolean |  |  | Show value labels (bars: boolean; columns: 'always'\|'hover'\|'off'). |
| `thick` | boolean |  |  | Thicker bars. |
| `tick-position` | string |  | `top`, `bottom` | Axis tick position. |
| `background` | boolean |  |  | Draw a light background bar behind each bar (good for percentages). |
| `block-labels` | boolean |  |  | Put category labels on their own line above the bar (good for long labels). |
| `show-category-labels` | boolean |  |  | Show category labels. |
| `sort-bars` | boolean |  |  | Sort bars by value (descending). Recommended unless categories have a natural order. |
| `swap-labels` | boolean |  |  | Swap category and value label positions. |
| `thick-arrows` | boolean |  |  | Thicker arrows in arrow plots. |
| `value-label-alignment` | string |  | `left`, `right` | Value label position for bars. |
| `chart-type-set` | boolean |  |  |  |
| `color-outline` | string | `"#fff"` | `#fff`, `#ffffff`, `#2e2e2e`, `#c71e1d` |  |
| `fixed-symbol` | string | `"symbolCircle"` | `symbolCircle`, `symbolDiamond`, `symbolSquare` |  |
| `hover-highlight` | boolean | `true` |  |  |
| `label-format` | string | `"auto"` | `auto`, `YYYY` |  |
| `legend-offset-x` | number | `0` |  |  |
| `legend-offset-y` | number | `0` |  |  |
| `negativeColor` | object |  |  |  |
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
| `date-label-format` | string |  | `YYYY` |  |
| `compact-group-labels` | boolean |  |  |  |
| `force-grid` | boolean |  |  |  |
| `value-label-visibility` | string |  | `always` |  |
| `highlight-range` | boolean |  |  |  |
| `size-legend-title` | string \| null | `null` |  |  |
| `custom-colors` |  |  |  |  |
| `size-legend-values` | null | `null` |  |  |

_Generated from Datawrapper's defaultMetadata and 3000 public charts (2026-11-29)._
