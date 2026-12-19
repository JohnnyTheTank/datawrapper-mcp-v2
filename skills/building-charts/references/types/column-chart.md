# Column chart (`column-chart`)

One value over a limited number of time periods (≤ ~30) or a distribution (histogram).

**Avoid when:** Many time points (use a line chart) or long category names (use bars).

**Data:** First column: labels or dates. Second column: one numeric value. Extra numeric columns can serve as overlays (targets, error ranges) or tooltips; use grouped columns to compare series.

```
Year,Unemployment rate
2019,5.0
2020,5.9
2021,5.7
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `column` | number | no | yes |
| `column2` | number | no | yes |
| `columns` | number | yes | no |
| `labels` | text, date | no | no |

## `style` fields

The fields of `style` (create_chart, update_chart) that this type supports; other fields are ignored with a warning.

| Field | Type | Description |
|---|---|---|
| `base_color` | string \| number | Main color for all marks. |
| `series_colors` | {…} | Colors per series/category: {'Germany': '#c71e1d'}. Keys are column names (lines, columns) or category values (bars, pies, scatter color column, categorical maps). Readers tell about 7 colors apart; grey reads as context or as a rest category ('Other', 'No data'). |
| `highlight` | string[] | Series (column names) or categories (row labels) to highlight; everything else turns grey. One to three highlighted items keep a chart with many series readable. |
| `negative_color` | string | Hex color for negative values (column charts; for bars use color_by). |
| `sort` | "desc" \| "asc" \| "none" | Sort bars/columns/ranges/slices/table rows by value. |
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
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `valueLabels` | object | `{"enabled":true,"preventOverlap":true,"format":null,"placement":"ou…` |  | Column/line value labels: {enabled, show: 'always'\|'hover', placement: 'inside'\|'outside'\|'below', format, preventOverlap}. |
| `y-grid-format` | string | `"0,0.[00]"` | `auto`, `0%`, `0,0.[00]` | Y axis label format ('auto' or numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.) |
| `bar-padding` | number | `60` |  | Gap between columns in percent of the column width (default 60). |
| `color-by-column` | boolean | `false` |  | Color bars by a category column (set axes.colors to the column). |
| `color-category` | object | `{"map":{},"categoryOrder":[],"categoryLabels":{},"excludeFromKey":[]}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `custom-range` | array | `["",""]` |  | Value axis range [min, max] for bar charts; '' = auto. |
| `custom-range-x` | array | `["",""]` |  | X axis range as [min, max]; '' for automatic. |
| `custom-ticks-x` | string | `""` |  | Comma-separated explicit x ticks (numbers or dates). Empty = automatic. |
| `plotHeightFixed` | number | `300` |  | Plot height in px when plotHeightMode = 'fixed'. |
| `plotHeightMode` | string | `"fixed"` | `fixed`, `ratio` | How the plot height is determined. |
| `plotHeightRatio` | number | `0.5` |  | Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide). |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `show-color-key` | boolean | `false` |  | Show a color legend (key) above the chart. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `x-grid-format` | string | `"auto"` | `auto`, `YYYY` | X axis label format ('auto' or format string). numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `rotate-labels` | string \| boolean | `"auto"` | `auto` | Rotate x-axis labels of column charts ('auto' rotates long labels). |
| `compare` | object | `{"enabled":false,"differenceLabel":true}` |  | Column charts: compare with a second column (axes.column2): {enabled, differenceLabel}. |
| `overlays` | array | `[]` |  | Bar/column overlays: [{id, type: 'value' (one column, e.g. a target) \| 'range' (from/to columns, e.g. a confidence interval), from: '<column>', to: '<column>' (range only; value overlays use `to`), title, color, opacity (0–1), pattern: 'solid'\|'diagonal-up'\|'diagonal-down', labelDirectly, showInColorKey}]. Prefer style.overlays. |
| `reverse-order` | boolean | `false` |  | Reverse the order of bars/rows. |
| `sort-by` | string | `"first"` | `first` | Sort criterion (depends on chart type, e.g. 'end', 'start', 'difference', 'change'). |
| `stack-color-legend` | boolean | `false` |  | Stack legend items vertically instead of inline. |
| `xGridAlignment` | string | `"baseline"` | `baseline` | Column charts: x labels at the zero line or below the chart. |
| `custom-range-y` | array |  |  | Y axis range as [min, max]; use '' for automatic, e.g. [0, ''] to start at zero. |
| `x-grid` | string |  | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `y-grid` | string |  | `on`, `off`, `ticks` | Horizontal grid lines. |
| `custom-ticks-y` | string |  |  | Comma-separated explicit y ticks, e.g. '0,25,50,75,100'. Empty = automatic. |
| `show-tooltips` | boolean |  |  | Show tooltips on hover. |
| `y-grid-label-align` | string |  | `left`, `right` | Alignment of y axis labels. |
| `y-grid-labels` | string |  | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `categoryLabels` | object |  |  | Column/line charts: label series directly or in a color key: {enabled, position: 'direct'\|'color-key'}. |
| `series-padding` | number |  |  | Grouped columns: gap between the groups in percent. |
| `totalsLabels` | boolean |  |  | Stacked column charts: show the total above each column. |
| `colorPanelTitles` | boolean |  |  | Small multiples: color panel titles like their line. |
| `gridColumnCount` | number |  |  | Small multiples: panels per row on desktop (gridLayout 'fixedCount'). |
| `gridColumnCountMobile` | number |  |  | Small multiples: panels per row on mobile. |
| `gridColumnMinWidth` | number |  |  | Small multiples: minimum panel width in px (gridLayout 'minimumWidth'). |
| `gridLayout` | string |  | `fixedCount`, `minimumWidth` | Small multiples: fixed number of panels per row or a minimum panel width. |
| `gridRowHeightFixed` | number |  |  | Small multiples: panel height in px. |
| `gridRowHeightMode` | string |  | `fixed`, `ratio` | Small multiples: panel height mode. |
| `gridRowHeightRatio` | number |  |  | Small multiples: panel height as a share of its width. |
| `independentYScales` | boolean |  |  | Small multiples: every panel gets its own y scale (turns off custom range, ticks and log). Current form {enabled, rounded, extendToZero (lines only)}; a plain boolean still works. |
| `sort` | object |  |  | Small multiples: sort the panels {enabled, by: 'start'\|'end'\|'diff'\|'change'\|'range'\|'title', reverse, series}. `series` is the line to sort by when panels have several lines; without it they are not sorted. |
| `xGridLabelAllColumns` | boolean |  |  | Small multiples: x-axis labels in every panel. |
| `yGridLabelAllColumns` | boolean |  |  | Small multiples: y-axis labels in every panel. |
| `negativeColor` | object | `{"enabled":false,"value":null}` |  |  |
| `custom-ticks` | string | `""` |  |  |
| `grid-lines` | string \| boolean | `"show"` | `show`, `true`, `false` |  |
| `grid-lines-x` | object | `{"enabled":false,"type":"ticks"}` |  |  |
| `yAxisLabels` | object | `{"enabled":true,"placement":"outside","alignment":"left"}` |  |  |
| `absolute-scale` | boolean | `false` |  |  |
| `disable-tabs` | boolean | `true` |  |  |
| `sort-values` | boolean | `false` |  |  |
| `chart-type-set` | boolean |  |  |  |
| `label-margin` | number |  |  |  |
| `color-key` | boolean \| object |  |  |  |
| `reverse-color-legend` | boolean |  |  |  |
| `category` | string |  | `direct` |  |
| `label-space` | number |  |  |  |
| `panels` | object |  |  |  |
| `panelSortIndexes` | object |  |  |  |
| `syncMultipleTooltips` | boolean |  |  |  |
| `text-annotations[]` | object |  |  |  |
| `independentYScalesRounded` | boolean |  |  |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 2500 public charts (2026-12-19)._
