# Multiple column charts (`multiple-columns`)

Small multiples: one column chart per series with shared or separate scales.

**Data:** First column: x labels/dates. One numeric column per small chart.

```
Year,Berlin,Hamburg,Munich
2020,3.7,1.9,1.5
2021,3.7,1.9,1.5
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `colors` | text, date | no | yes |
| `x` | text, date | no | no |
| `y` | number | yes | no |

## `style` fields

The fields of `style` (create_chart, update_chart) that this type supports; other fields are ignored with a warning.

| Field | Type | Description |
|---|---|---|
| `base_color` | string \| number | Main color for all marks. |
| `series_colors` | {…} | Colors per series/category: {'Germany': '#c71e1d'}. Keys are column names (lines, columns) or category values (bars, pies, scatter color column, categorical maps). Readers tell about 7 colors apart; grey reads as context or as a rest category ('Other', 'No data'). |
| `highlight` | string[] | Series (column names) or categories (row labels) to highlight; everything else turns grey. One to three highlighted items keep a chart with many series readable. |
| `negative_color` | string | Hex color for negative values (column charts; for bars use color_by). |
| `sort` | "desc" \| "asc" \| "none" | Sort bars/columns/ranges/slices/table rows by value. |
| `sort_by` | string | Tables and grouped/stacked/split bars: column to sort by. Arrow/range/dot plots: 'start'\|'end'\|'difference'\|'change'. Small multiples: also 'range'\|'title'. |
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
| `tooltip` | boolean \| {title, body, sticky} | Custom tooltip templates (maps, scatter). {{ var }}: column name lower-cased, spaces → '_', other non-[a-z0-9_] removed (see column_variables); quoted names work. Supports FORMAT(x, '0.0'), ROUND(), IF() and HTML. |
| `tooltip.title` | string |  |
| `tooltip.body` | string |  |
| `tooltip.sticky` | boolean |  |
| `dark_mode` | "auto" \| "auto_keep_colors" \| "light" | 'auto' follows the reader's OS dark mode (colors adapted); 'auto_keep_colors' too but keeps your colors; 'light' always light. |
| `footer_buttons` | "get-the-data" \| "download-image" \| "download-pdf" \| "download-svg"… | Footer links shown under the chart (others are hidden). |
| `overlays` | {type, column, from, to, title, color, opacity, pattern, label_dire… | Bars/columns: targets or error ranges drawn on top of the bars (confidence intervals). |
| `overlays.type` | "value" \| "range" | 'value' = a marker per bar (target); 'range' = from/to (error range). |
| `overlays.column` | string | value overlays: column with the value. |
| `overlays.from` | string | range overlays: lower bound column. |
| `overlays.to` | string | range overlays: upper bound column. |
| `overlays.title` | string | Name in the color key. |
| `overlays.color` | string \| number |  |
| `overlays.opacity` | number |  |
| `overlays.pattern` | "solid" \| "diagonal-up" \| "diagonal-down" |  |
| `overlays.label_directly` | boolean | Label the overlay on the first bar (default true). |
| `overlays.in_legend` | boolean | Show in the color key (default true). |
| `value_label_position` | "inside" \| "outside" \| "below" \| "left" \| "right" | Columns: inside/outside/below; bars: left/right. |
| `bar_gap` | number | Columns: gap between columns in % (default 60). |
| `independent_scales` | boolean \| {extend_to_zero} | Split bars and small multiples: one scale per column/panel (default shared; harder to compare). Multiple lines: {extend_to_zero}. |
| `independent_scales.extend_to_zero` | boolean |  |
| `x_ticks` | number,string[] | Explicit x-axis ticks (lines, areas, columns, scatter). |
| `panels` | {per_row, per_row_mobile, min_width, sort_by, sort_series, reverse,… | Small multiples (multiple-lines/-columns): layout and order. Panels are value columns, or values of the panel column in grouped multiple-lines data (Date, Panel, A, B). |
| `panels.per_row` | number | Panels per row on desktop. |
| `panels.per_row_mobile` | number |  |
| `panels.min_width` | number | Instead of per_row: minimum panel width in px. |
| `panels.sort_by` | "start" \| "end" \| "difference" \| "change" \| "range" \| "title" |  |
| `panels.sort_series` | string | Grouped data: line to sort by. |
| `panels.reverse` | boolean | Lowest first (default: highest first). |
| `panels.labels_all_panels` | boolean | Axis labels in every panel. |
| `panels.repeat` | {column, color, dash, width, in_legend, own_panel}[] | multiple-lines: columns drawn as a reference line in every panel (total, average, benchmark). |
| `panels.hide` | string[] | Panels to drop. |
| `panels.titles` | {…} | Titles per panel, e.g. {'DE': 'Germany<br>−18 %'} (HTML: b, i, br, span). |
| `panels.formats` | {…} | Grouped data: units, {'Rain': {append: ' mm'}}. |
| `hide_title` | boolean | Hide the title but keep it for search (e.g. when the article has a headline). |
| `share_buttons` | boolean | Show social share buttons. |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `bar-padding` | number | `60` |  | Gap between columns in percent of the column width (default 60). |
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `color-by-column` | boolean | `false` |  | Color bars by a category column (set axes.colors to the column). |
| `color-category` | object | `{"map":{},"categoryLabels":{},"categoryOrder":[],"excludeFromKey":[]}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `colorPanelTitles` | boolean | `false` |  | Small multiples: color panel titles like their line. |
| `custom-range-x` | array | `["",""]` |  | X axis range as [min, max]; '' for automatic. |
| `custom-range-y` | array | `["",""]` |  | Y axis range as [min, max]; use '' for automatic, e.g. [0, ''] to start at zero. |
| `custom-ticks-x` | string | `""` |  | Comma-separated explicit x ticks (numbers or dates). Empty = automatic. |
| `custom-ticks-y` | string | `""` |  | Comma-separated explicit y ticks, e.g. '0,25,50,75,100'. Empty = automatic. |
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `gridColumnCount` | number | `4` |  | Small multiples: panels per row on desktop (gridLayout 'fixedCount'). |
| `gridColumnCountMobile` | number | `2` |  | Small multiples: panels per row on mobile. |
| `gridColumnMinWidth` | number | `200` |  | Small multiples: minimum panel width in px (gridLayout 'minimumWidth'). |
| `gridLayout` | string | `"fixedCount"` | `fixedCount`, `minimumWidth` | Small multiples: fixed number of panels per row or a minimum panel width. |
| `gridRowHeightFixed` | number | `140` |  | Small multiples: panel height in px. |
| `gridRowHeightMode` | string | `"fixed"` | `fixed`, `ratio` | Small multiples: panel height mode. |
| `gridRowHeightRatio` | number | `1` |  | Small multiples: panel height as a share of its width. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `independentYScales` | object \| boolean | `{"enabled":false,"rounded":true}` |  | Small multiples: every panel gets its own y scale (turns off custom range, ticks and log). Current form {enabled, rounded, extendToZero (lines only)}; a plain boolean still works. |
| `overlays` | array | `[]` |  | Bar/column overlays: [{id, type: 'value' (one column, e.g. a target) \| 'range' (from/to columns, e.g. a confidence interval), from: '<column>', to: '<column>' (range only; value overlays use `to`), title, color, opacity (0–1), pattern: 'solid'\|'diagonal-up'\|'diagonal-down', labelDirectly, showInColorKey}]. Prefer style.overlays. |
| `plotHeightFixed` | number |  |  | Plot height in px when plotHeightMode = 'fixed'. |
| `plotHeightMode` | string |  | `fixed`, `ratio` | How the plot height is determined. |
| `plotHeightRatio` | number |  |  | Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide). |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `reverse-order` | boolean | `false` |  | Reverse the order of bars/rows. |
| `rotate-labels` | string | `"auto"` | `auto`, `off` | Rotate x-axis labels of column charts ('auto' rotates long labels). |
| `show-color-key` | boolean | `false` |  | Show a color legend (key) above the chart. |
| `show-tooltips` | boolean | `true` |  | Show tooltips on hover. |
| `sort` | object | `{"enabled":false,"reverse":false,"by":"end"}` |  | Small multiples: sort the panels {enabled, by: 'start'\|'end'\|'diff'\|'change'\|'range'\|'title', reverse, series}. `series` is the line to sort by when panels have several lines; without it they are not sorted. |
| `stack-color-legend` | boolean | `false` |  | Stack legend items vertically instead of inline. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `valueLabels` | object | `{"enabled":false,"format":null,"placement":"outside","preventOverla…` |  | Column/line value labels: {enabled, show: 'always'\|'hover', placement: 'inside'\|'outside'\|'below', format, preventOverlap}. |
| `x-grid` | string | `"off"` | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `x-grid-format` | string | `"auto"` | `auto`, `YYYY` | X axis label format ('auto' or format string). numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `xGridAlignment` | string | `"baseline"` | `baseline` | Column charts: x labels at the zero line or below the chart. |
| `xGridLabelAllColumns` | boolean | `false` |  | Small multiples: x-axis labels in every panel. |
| `y-grid` | string | `"on"` | `on`, `off`, `ticks` | Horizontal grid lines. |
| `y-grid-format` | string | `"auto"` | `auto`, `0%`, `0.[0]%` | Y axis label format ('auto' or numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.) |
| `y-grid-label-align` | string | `"left"` | `left`, `right` | Alignment of y axis labels. |
| `y-grid-labels` | string | `"inside"` | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `yGridLabelAllColumns` | boolean | `false` |  | Small multiples: y-axis labels in every panel. |
| `custom-range` | array |  |  | Value axis range [min, max] for bar charts; '' = auto. |
| `sort-by` | string |  | `first` | Sort criterion (depends on chart type, e.g. 'end', 'start', 'difference', 'change'). |
| `categoryLabels` | object |  |  | Column/line charts: label series directly or in a color key: {enabled, position: 'direct'\|'color-key'}. |
| `series-padding` | number |  |  | Grouped columns: gap between the groups in percent. |
| `totalsLabels` | boolean |  |  | Stacked column charts: show the total above each column. |
| `compare` | object |  |  | Column charts: compare with a second column (axes.column2): {enabled, differenceLabel}. |
| `tooltip-number-format` | string \| null | `null` | `0%` | Number format in tooltips. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `tooltip-x-format` | string \| null | `null` |  | Date/number format of the x value in tooltips, e.g. 'MMMM YYYY'. |
| `chart-type-set` | boolean |  |  |  |
| `highlights` | array | `[]` |  |  |
| `negativeColor` | object | `{"enabled":false,"value":null}` |  |  |
| `panels` | object | `{}` |  |  |
| `panelSortIndexes` | object | `{}` |  |  |
| `syncMultipleTooltips` | boolean | `true` |  |  |
| `x-grid-labels` | string | `"on"` | `on` |  |
| `label-margin` | number |  |  |  |
| `independentYScalesRounded` | boolean |  |  |  |
| `absolute-scale` | boolean |  |  |  |
| `custom-ticks` | string |  |  |  |
| `grid-lines` | string |  | `show` |  |
| `grid-lines-x` | object |  |  |  |
| `sort-values` | boolean |  |  |  |
| `yAxisLabels` | object |  |  |  |
| `category` | string |  | `direct` |  |
| `color-key` | boolean |  |  |  |
| `label-space` | number |  |  |  |
| `reverse-color-legend` | boolean |  |  |  |
| `disable-tabs` | boolean |  |  |  |
| `text-annotations[]` | object |  |  |  |
| `connect-bars` | boolean |  |  |  |
| `normalize` | boolean |  |  |  |
| `rotation_angle` | number |  |  |  |
| `range-annotations[]` | object |  |  |  |
| `overlays[]` | object |  |  |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 2500 public charts (2026-12-19)._
