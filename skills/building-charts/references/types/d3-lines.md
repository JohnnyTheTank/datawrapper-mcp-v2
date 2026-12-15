# Line chart (`d3-lines`)

Change over time with many data points; comparing up to ~8 series over time.

**Avoid when:** Categories without order (use bars) or very few points (use columns).

**Data:** First column: dates or numbers (x axis). Further columns: one numeric column per line. Column headers become line labels.

```
Date,Germany,France
2020-01,4.1,3.9
2020-02,4.3,4.0
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `x` | text, date, number | no | no |
| `y` | number | yes | no |

## Tips

- Rename columns to readable labels before uploading — headers are shown as line labels.
- Line charts do not need to start at zero; set custom-range-y only when it helps.
- More than ~8 lines: highlight a few (highlighted-series) or use multiple-lines.

## `style` fields

The fields of `style` (create_chart, update_chart) that this type supports; other fields are ignored with a warning.

| Field | Type | Description |
|---|---|---|
| `base_color` | string \| number | Main color for all marks. |
| `series_colors` | {…} | Colors per series/category: {'Germany': '#c71e1d'}. Keys are column names (lines, columns) or category values (bars, pies, scatter color column, categorical maps). Readers tell about 7 colors apart; grey reads as context or as a rest category ('Other', 'No data'). |
| `highlight` | string[] | Series (column names) or categories (row labels) to highlight; everything else turns grey. One to three highlighted items keep a chart with many series readable. |
| `value_labels` | boolean \| "always" \| "hover" \| "off" | Show value labels on bars/columns/lines/pies (true = always, 'hover', false = off). |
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
| `line_width` | "thinnest" \| "thin" \| "medium" \| "thick" | Width of all lines (line charts). |
| `line_symbols` | "none" \| "last" \| "every" \| "first" \| "both" | Dots on line data points ('both' = first and last). |
| `interpolation` | "linear" \| "curved" \| "step" \| "step-after" \| "step-before" | Line interpolation. With gaps or to show where data points are, prefer 'step-after'/'step-before'. |
| `plot_height` | number \| {ratio} | Plot height in px (lines, areas, columns, scatter, small-multiple panels; maps: maximum height), or {ratio} to keep the aspect ratio. Bars, dot plots and tables grow with their rows. |
| `plot_height.ratio` | number | Height as a share of the width, e.g. 0.5. |
| `tooltip` | boolean \| {title, body, sticky} | Custom tooltip templates (maps, scatter). {{ var }}: column name lower-cased, spaces → '_', other non-[a-z0-9_] removed (see column_variables); quoted names work. Supports FORMAT(x, '0.0'), ROUND(), IF() and HTML. |
| `tooltip.title` | string |  |
| `tooltip.body` | string |  |
| `tooltip.sticky` | boolean |  |
| `dark_mode` | "auto" \| "auto_keep_colors" \| "light" | 'auto' follows the reader's OS dark mode (colors adapted); 'auto_keep_colors' too but keeps your colors; 'light' always light. |
| `footer_buttons` | "get-the-data" \| "download-image" \| "download-pdf" \| "download-svg"… | Footer links shown under the chart (others are hidden). |
| `area_fills` | {from, to, color, opacity, negative_color, interpolation}[] | Line charts: fill the area between two lines or a line and zero. |
| `area_fills.from` | string | Column name. |
| `area_fills.to` | string | Column name or 'zero' for the zero line. |
| `area_fills.color` | string |  |
| `area_fills.opacity` | number | Default 0.3. |
| `area_fills.negative_color` | string | Second color where `from` is above `to` (the difference to − from is negative). |
| `area_fills.interpolation` | "linear" \| "curved" \| "step-after" \| "step-before" | Match the lines' interpolation (step-after for step lines). |
| `band` | {lower, upper, color, opacity} | Line charts: confidence band between two columns (fill + both bound lines hidden). |
| `band.lower` | string | Column name. |
| `band.upper` | string | Column name. |
| `band.color` | string |  |
| `band.opacity` | number |  |
| `ridgeline` | {overlap, color, opacity} | Line charts: ridgeline (joy) plot — each value column becomes a filled ridge stacked from top (first column) to bottom, for distributions over many years or groups. Datawrapper has no native type; the server adds offset base columns. |
| `ridgeline.overlap` | number | How far each series reaches into the one above (0 = none, default 0.5). |
| `ridgeline.color` | string | Fill color of all ridges (default: the series colors). |
| `ridgeline.opacity` | number | Fill opacity (default 0.85). |
| `series_styles` | {…} | Line charts: per-series styling, e.g. {'Forecast': {dash: 'dashed'}, 'Average': {width: 'thin'}}; width 'invisible' + symbols 'every' draws dots only. |
| `series_styles.width` | "thinnest" \| "thin" \| "medium" \| "thick" \| "invisible" |  |
| `series_styles.dash` | "solid" \| "dashed" \| "dotted" |  |
| `series_styles.symbols` | "none" \| "last" \| "every" \| "first" \| "both" |  |
| `series_styles.label` | "direct" \| "legend" \| "none" |  |
| `series_styles.connect_gaps` | boolean | Draw the line across empty cells (series with fewer data points than the others). |
| `series_styles.symbol_style` | "filled" \| "hollow" | Hollow = ring in the line color. |
| `series_styles.symbol_size` | number | Symbol size in px (default 3). |
| `series_styles.value_labels` | boolean \| {max, last_outside} | Label values on this line: true, false or {max, last_outside}. |
| `connect_gaps` | boolean | Line charts: draw every line across empty cells (yearly next to monthly series). Default false: an empty cell breaks the line. |
| `x_ticks` | number,string[] | Explicit x-axis ticks (lines, areas, columns, scatter). |
| `hide_title` | boolean | Hide the title but keep it for search (e.g. when the article has a headline). |
| `share_buttons` | boolean | Show social share buttons. |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `y-grid-format` | string | `"auto"` | `auto`, `0%`, `0`, `0.00%`, `0.0%`, `0.00`, `0,0`, `0.[0]a` | Y axis label format ('auto' or numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.) |
| `custom-range-y` | array | `["",""]` |  | Y axis range as [min, max]; use '' for automatic, e.g. [0, ''] to start at zero. |
| `custom-ticks-y` | string | `""` |  | Comma-separated explicit y ticks, e.g. '0,25,50,75,100'. Empty = automatic. |
| `scale-y` | string | `"linear"` | `linear`, `log` | Y axis scale. |
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `color-category` | object | `{"map":{}}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `connector-lines` | boolean | `true` |  | Draw connector lines from line ends to their labels. |
| `custom-area-fills` | array | `[]` |  | Fill the area between two lines (or a line and the zero line): [{from: '<column>', to: '<column>' \| '--zero-baseline--', color, opacity (0–1), useMixedColors, colorNegative, interpolation}]. |
| `custom-range-x` | array | `["",""]` |  | X axis range as [min, max]; '' for automatic. |
| `custom-ticks-x` | string | `""` |  | Comma-separated explicit x ticks (numbers or dates). Empty = automatic. |
| `interpolation` | string | `"linear"` | `linear`, `monotone-x`, `step`, `step-after`, `step-before`, `cardinal`, `natural` | Line curve. |
| `label-colors` | boolean | `false` |  | Color line/direct labels like their series. |
| `lines` | object | `{}` |  | Per-line styling keyed by column name: {'<column>': {width: 'style0'(2px)\|'style1'(3px)\|'style2'(4px)\|'style3'(1px)\|'invisible', dash: 'style1' (dotted)\|'style2' (short dashes)\|'style3' (long dashes), connectMissingPoints (draw across empty cells), repeat: {enabled, color, dash, width, showInLegend} (multiple-lines: the line in every panel), interpolation, symbols: {enabled, shape, style, on: 'every'\|'last'\|'first'\|'both', size}, valueLabels: {enabled, first, last, maxInnerLabels, lastValueOutside}, directLabel, colorKey}}. |
| `overlays` | array |  |  | Bar/column overlays: [{id, type: 'value' (one column, e.g. a target) \| 'range' (from/to columns, e.g. a confidence interval), from: '<column>', to: '<column>' (range only; value overlays use `to`), title, color, opacity (0–1), pattern: 'solid'\|'diagonal-up'\|'diagonal-down', labelDirectly, showInColorKey}]. Prefer style.overlays. |
| `plotHeightFixed` | number | `300` |  | Plot height in px when plotHeightMode = 'fixed'. |
| `plotHeightMode` | string | `"fixed"` | `fixed`, `ratio` | How the plot height is determined. |
| `plotHeightRatio` | number | `0.5` |  | Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide). |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `show-tooltips` | boolean | `true` |  | Show tooltips on hover. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `value-label-colors` | boolean | `true` |  | Color value labels like their series. |
| `x-grid` | string | `"off"` | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `x-grid-format` | string | `"auto"` | `auto`, `YYYY`, `MMM` | X axis label format ('auto' or format string). numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `y-grid` | string | `"on"` | `on`, `off`, `ticks` | Horizontal grid lines. |
| `y-grid-label-align` | string | `"left"` | `left`, `right` | Alignment of y axis labels. |
| `y-grid-labels` | string | `"auto"` | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `y-grid-subdivide` | boolean | `true` |  | Allow intermediate grid lines between ticks. |
| `stack-color-legend` | boolean |  |  | Stack legend items vertically instead of inline. |
| `show-color-key` | boolean |  |  | Show a color legend (key) above the chart. |
| `area-opacity` | number \| string |  |  | Opacity of areas (0–1). |
| `area-separator-lines` | boolean |  |  | Draw separator lines between stacked areas. |
| `colorPanelTitles` | boolean |  |  | Small multiples: color panel titles like their line. |
| `gridColumnCount` | number |  |  | Small multiples: panels per row on desktop (gridLayout 'fixedCount'). |
| `gridColumnCountMobile` | number |  |  | Small multiples: panels per row on mobile. |
| `gridColumnMinWidth` | number |  |  | Small multiples: minimum panel width in px (gridLayout 'minimumWidth'). |
| `gridLayout` | string |  | `fixedCount`, `minimumWidth` | Small multiples: fixed number of panels per row or a minimum panel width. |
| `gridRowHeightFixed` | number |  |  | Small multiples: panel height in px. |
| `gridRowHeightMode` | string |  | `fixed`, `ratio` | Small multiples: panel height mode. |
| `gridRowHeightRatio` | number |  |  | Small multiples: panel height as a share of its width. |
| `independentYScales` | boolean \| object |  |  | Small multiples: every panel gets its own y scale (turns off custom range, ticks and log). Current form {enabled, rounded, extendToZero (lines only)}; a plain boolean still works. |
| `sort` | object |  |  | Small multiples: sort the panels {enabled, by: 'start'\|'end'\|'diff'\|'change'\|'range'\|'title', reverse, series}. `series` is the line to sort by when panels have several lines; without it they are not sorted. |
| `sort-areas` | string |  | `keep`, `asc`, `desc` | Area order. |
| `stack-to-100` | boolean |  |  | Stack areas to 100% (shares). |
| `xGridLabelAllColumns` | boolean |  |  | Small multiples: x-axis labels in every panel. |
| `yGridLabelAllColumns` | boolean |  |  | Small multiples: y-axis labels in every panel. |
| `areaFill` | object |  |  | Multiple lines with one line per panel: fill below each line {enabled, to, color, opacity, useLineColor, colorNegative}. |
| `stack-areas` | boolean |  |  | Stack the areas on top of each other. |
| `tooltip-number-format` | string \| null | `null` | `0.0`, `0`, `0.0%`, `0,0` | Number format in tooltips. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `tooltip-x-format` | string \| null | `null` |  | Date/number format of the x value in tooltips, e.g. 'MMMM YYYY'. |
| `value-labels-format` | string \| null | `null` | `0`, `0,0.[00]` | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `labelMargin` | object | `{"custom":false,"autoMobile":true,"size":50}` |  | Space reserved for line labels: {custom: bool, size: px, autoMobile: bool}. |
| `chart-type-set` | boolean |  |  |  |
| `label-margin` | number \| boolean |  |  |  |
| `variate-colors` | boolean |  |  |  |
| `text-annotations[]` | object |  |  |  |
| `custom-area-fills[]` | object |  |  |  |
| `reverse-color-legend` | boolean |  |  |  |
| `area-separator-color` | number \| string |  |  |  |
| `panels` | object |  |  |  |
| `panelSortIndexes` | object |  |  |  |
| `syncMultipleTooltips` | boolean |  |  |  |
| `independentYScalesRounded` | boolean |  |  |  |
| `range-annotations[]` | object |  |  |  |
| `symbols` | object |  |  |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 2500 public charts (2026-12-02)._
