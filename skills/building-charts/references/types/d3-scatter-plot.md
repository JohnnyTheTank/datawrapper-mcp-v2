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

## `style` fields

The fields of `style` (create_chart, update_chart) that this type supports; other fields are ignored with a warning.

| Field | Type | Description |
|---|---|---|
| `base_color` | string \| number | Main color for all marks. |
| `series_colors` | {…} | Colors per series/category: {'Germany': '#c71e1d'}. Keys are column names (lines, columns) or category values (bars, pies, scatter color column, categorical maps). Readers tell about 7 colors apart; grey reads as context or as a rest category ('Other', 'No data'). |
| `highlight` | string[] | Series (column names) or categories (row labels) to highlight; everything else turns grey. One to three highlighted items keep a chart with many series readable. |
| `number_format` | string | numeral.js format for values, e.g. '0,0', '0.0', '0.[00]', '0%' (adds a % sign; values are not multiplied — 0–1 shares also need number_divisor: -2), '0.0a' (1.2k). |
| `number_prepend` | string | Text before numbers, e.g. '$' or '€ '. |
| `number_append` | string | Text after numbers, e.g. ' %' or ' Mio.'. |
| `number_divisor` | number | Divide values by 10^n before display: 3 = thousands, 6 = millions, 9 = billions, -2 = multiply by 100. |
| `number_columns` | string[] | Columns the number format applies to (default: all numeric columns). |
| `y_range` | [number,string,null, number,string,null] | Value axis range [min, max]; null = automatic, e.g. [0, null] to start at zero. |
| `x_range` | [number,string,null, number,string,null] | X axis range [min, max] (lines, area, scatter, columns). |
| `y_ticks` | number,string[] | Explicit value axis ticks / grid lines. |
| `y_format` | string | Value axis label format ('0%', '0,0', '$0a', …). |
| `x_format` | string | X axis label format, e.g. 'YYYY', "MMM 'YY" for dates, '0,0' for numbers. |
| `log_scale` | boolean \| "x" \| "y" \| "both" | Logarithmic value axis (true = y). Scatter plots: 'x', 'y' or 'both'. |
| `grid` | "on" \| "off" \| "lines" \| "labels" | Value-axis grid. Scatter plots (both axes): 'lines' = lines without labels, 'labels' = labels only. |
| `legend` | boolean \| {enabled, title, position, labels, custom_labels, orienta… | Show the color key / legend (true/false), or an object with title, position and labels. Column and line charts: false labels series directly. |
| `legend.enabled` | boolean | Default true. |
| `legend.title` | string | Legend title (maps, tables), e.g. 'Unemployment rate in %'. |
| `legend.position` | string | Maps: above \| below \| inside-left-top \| inside-right-top \| inside-left-bottom \| inside-right-bottom. Tables: above \| below. Pies: top \| bottom \| left \| right. |
| `legend.labels` | "ranges" \| "ruler" \| "custom" | Maps/tables: label style. |
| `legend.custom_labels` | string[] | Maps/tables: one label per step. |
| `legend.orientation` | "horizontal" \| "vertical" | Maps: legend direction. |
| `legend.reverse` | boolean |  |
| `legend.interactive` | boolean | Maps/tables: highlight regions on hover over the legend. |
| `plot_height` | number \| {ratio} | Plot height in px (lines, areas, columns, scatter, small-multiple panels; maps: maximum height), or {ratio} to keep the aspect ratio. Bars, dot plots and tables grow with their rows. |
| `plot_height.ratio` | number | Height as a share of the width, e.g. 0.5. |
| `tooltip` | boolean \| {title, body, sticky} | Custom tooltip templates (maps, scatter). {{ variable }}: the column name lower-cased, spaces → '_', other characters outside a-z/0-9/_ removed ('Einwohner je km²' → einwohner_je_km); a quoted column name ({{ "Einwohner je km²" }}) is translated, and create_chart/analyze_data return the variables. Supports FORMAT(x, '0.0'), ROUND(), IF() and HTML. |
| `tooltip.title` | string |  |
| `tooltip.body` | string |  |
| `tooltip.sticky` | boolean |  |
| `dark_mode` | "auto" \| "auto_keep_colors" \| "light" | 'auto' follows the reader's OS dark mode (colors adapted); 'auto_keep_colors' too but keeps your colors; 'light' always light. |
| `footer_buttons` | "get-the-data" \| "download-image" \| "download-pdf" \| "download-svg"… | Footer links shown under the chart (others are hidden). |
| `color_by` | string | Bars/dot plots/scatter: text column whose values color the bars/symbols (colors via series_colors). |
| `x_ticks` | number,string[] | Explicit x-axis ticks (lines, areas, columns, scatter). |
| `trend_line` | "linear" \| "quadratic" \| "cubic" \| "exponential" \| "logarithmic" \| … | Scatter: regression line (exponential needs y > 0) or a custom line from two points. |
| `trend_line.from` | [number, number] |  |
| `trend_line.to` | [number, number] |  |
| `trend_line.unlimited` | boolean | Extend beyond the two points. |
| `custom_lines` | {y, x, points, fn, color, opacity, width, style, stroke}[] | Scatter: reference lines/areas (diagonal y = x, quadrants, targets). |
| `custom_lines.y` | number | Horizontal line at y. |
| `custom_lines.x` | number | Vertical line at x. |
| `custom_lines.points` | [number, number][] | Line through points; 3+ points that close a shape draw an area. |
| `custom_lines.fn` | string | Function of x, e.g. 'y = 2*x + 1' (not on date axes). |
| `custom_lines.color` | string |  |
| `custom_lines.opacity` | number |  |
| `custom_lines.width` | number |  |
| `custom_lines.style` | "solid" \| "dashed" \| "dotted" |  |
| `custom_lines.stroke` | string | Areas: outline color (default: the fill color). |
| `symbols` | {opacity, outline, size, max_size, shape} | Scatter: symbol look. |
| `symbols.opacity` | number |  |
| `symbols.outline` | boolean |  |
| `symbols.size` | number | Fixed symbol size. |
| `symbols.max_size` | number | Largest symbol when sized by a column. |
| `symbols.shape` | "circle" \| "square" \| "diamond" \| "triangle" \| "cross" \| "star" \| "… |  |
| `size_legend` | boolean \| {title, position, layout, values, format, label_position} | Scatter: size legend (false hides it). |
| `size_legend.title` | string |  |
| `size_legend.position` | string |  |
| `size_legend.layout` | "stacked" \| "nested" | Circles side by side (default) or inside each other. |
| `size_legend.values` | number[] | Values shown (default: automatic). |
| `size_legend.format` | string | Number format of the labels, e.g. '0a'. |
| `size_legend.label_position` | "right" \| "below" |  |
| `axis_position` | {x, y} | Scatter: where the axes sit ('off' hides one, e.g. for timelines). |
| `axis_position.x` | "bottom" \| "top" \| "zero" \| "off" |  |
| `axis_position.y` | "left" \| "zero" \| "off" |  |
| `labels` | {always, auto} | Scatter: point labels without greying out the other points (unlike highlight). |
| `labels.always` | string[] | Points that keep a visible label (values of the label column). |
| `labels.auto` | boolean | Let Datawrapper label some points automatically. |
| `hide_title` | boolean | Hide the title but keep it for search (e.g. when the article has a headline). |
| `share_buttons` | boolean | Show social share buttons. |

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
| `tooltip` | object | `{"enabled":true,"title":"","body":"","sticky":false}` |  | Custom tooltip: {enabled, sticky, title: template, body: template, fields: {}}. Templates use {{ variable }}: the column name lower-cased, spaces → '_', other characters outside a-z/0-9/_ removed ('Einwohner je km²' → einwohner_je_km). Supports FORMAT(), ROUND(), CONCAT(), IF(cond, a, b) or cond ? a : b, and HTML. Links and <details> need sticky: true. |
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
