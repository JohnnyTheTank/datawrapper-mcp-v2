# Arrow plot (`d3-arrow-plot`)

Direction and size of change between two points in time per category.

**Data:** First column: labels. Two numeric columns: start value and end value.

```
Country,2000,2020
Germany,82,83
Italy,57,59
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `colors` | text, date | no | yes |
| `end` | number, date | no | no |
| `groups` | text | no | yes |
| `labels` | text, date | no | no |
| `start` | number, date | no | no |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `color-by-column` | boolean | `false` |  | Color bars by a category column (set axes.colors to the column). |
| `color-category` | object | `{"map":{},"categoryLabels":{},"categoryOrder":[]}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `custom-area-fills` | array |  |  | Fill the area between two lines (or a line and the zero line): [{from: '<column>', to: '<column>' \| '--zero-baseline--', color, opacity (0–1), useMixedColors, colorNegative, interpolation}]. |
| `custom-grid-lines` | string | `""` |  | Comma-separated values where vertical grid lines are drawn. |
| `custom-range` | array | `["",""]` |  | Value axis range [min, max] for bar charts; '' = auto. |
| `group-by-column` | boolean | `false` |  | Group bars by a column (set axes.groups). |
| `label-alignment` | string | `"left"` | `left`, `right` | Category label alignment. |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `range-extent` | string | `"nice"` | `nice`, `custom`, `data` | Axis extent. |
| `range-value-labels` | string | `"start"` | `diff`, `both`, `end` | Which value labels to show on ranges/arrows (e.g. 'both', 'start', 'end', 'none'). |
| `replace-flags` | object | `{"enabled":false,"style":"4x3"}` |  | Replace country names/codes in labels with flag icons: {enabled: bool, style: '4x3'\|'1x1'\|'circle'}. |
| `reverse-order` | boolean | `false` |  | Reverse the order of bars/rows. |
| `show-color-key` | boolean | `false` |  | Show a color legend (key) above the chart. |
| `show-group-labels` | boolean | `true` |  | Show group headings when bars are grouped. |
| `show-value-labels` | boolean | `true` |  | Show value labels (bars: boolean; columns: 'always'\|'hover'\|'off'). |
| `stack-color-legend` | boolean | `false` |  | Stack legend items vertically instead of inline. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `thick-arrows` | boolean | `false` |  | Thicker arrows in arrow plots. |
| `tick-position` | string | `"bottom"` | `top`, `bottom` | Axis tick position. |
| `value-label-format` | string | `"0,0.[00]"` | `0%`, `0,0.[00]` | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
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
| `x-grid` | string |  | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `x-grid-format` | string |  | `auto` | X axis label format ('auto' or format string). numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `y-grid` | string |  | `on`, `off`, `ticks` | Horizontal grid lines. |
| `y-grid-format` | string |  | `auto` | Y axis label format ('auto' or numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.) |
| `y-grid-label-align` | string |  | `left`, `right` | Alignment of y axis labels. |
| `y-grid-labels` | string |  | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `y-grid-subdivide` | boolean |  |  | Allow intermediate grid lines between ticks. |
| `background` | boolean |  |  | Draw a light background bar behind each bar (good for percentages). |
| `block-labels` | boolean |  |  | Put category labels on their own line above the bar (good for long labels). |
| `rules` | boolean |  |  | Draw separator rules between bars. |
| `show-category-labels` | boolean |  |  | Show category labels. |
| `sort-bars` | boolean |  |  | Sort bars by value (descending). Recommended unless categories have a natural order. |
| `swap-labels` | boolean |  |  | Swap category and value label positions. |
| `thick` | boolean |  |  | Thicker bars. |
| `value-label-alignment` | string |  | `left`, `right` | Value label position for bars. |
| `add-labels` | array |  |  | Labels to always show: list of label values. |
| `area-opacity` | number |  |  | Opacity of areas (0–1). |
| `auto-labels` | boolean |  |  | Automatically label some points. |
| `custom-lines` | string |  |  | Reference lines, one per line: 'x1,y1,x2,y2' (e.g. '0,0,100,100' for a diagonal). |
| `fixed-size` | number |  |  | Symbol size when no size column is set. |
| `highlight-labeled` | boolean |  |  | Highlight labeled points. |
| `max-size` | number |  |  | Maximum bubble size when sized by a column. |
| `regression` | boolean |  |  | Draw a regression/trend line. |
| `regression-method` | string |  | `linear`, `quadratic`, `cubic`, `exponential`, `logarithmic`, `power` | Trend line method (enable with 'regression': true). |
| `tooltip` | object |  |  | Custom tooltip: {enabled, sticky, title: template, body: template, fields: {}}. Templates use {{ column_name }} with column names lower-cased and non-alphanumerics replaced by '_'. Supports FORMAT(), ROUND(), IF() and HTML. |
| `x-format` | string |  |  | X axis label format. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `y-format` | string |  |  | Y axis label format. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `axis-label-format` | null | `null` |  | Axis label format. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `chart-type-set` | boolean |  |  |  |
| `date-label-format` | string | `"YYYY"` | `YYYY` |  |
| `negativeColor` | object |  |  |  |
| `overlays` | array |  |  |  |
| `sort-range` | object | `{"enabled":false,"by":"start"}` |  |  |
| `label-margin` | number |  |  |  |
| `show-arrow-key` | boolean | `false` |  |  |
| `compact-group-labels` | boolean |  |  |  |
| `force-grid` | boolean |  |  |  |
| `value-label-visibility` | string |  | `always` |  |
| `valueLabelFormatPercentage` | string | `"0.[0]%"` | `0.[0]%` |  |
| `custom-colors` | object |  |  |  |
| `base-color2` | number |  |  |  |
| `color-outline` | string |  | `#fff` |  |
| `colorPanelTitles` | boolean |  |  |  |
| `fixed-range-color` | string |  |  |  |
| `fixed-symbol` | string |  |  |  |
| `gridColumnCount` | number |  |  |  |
| `gridColumnCountMobile` | number |  |  |  |
| `gridColumnMinWidth` | number |  |  |  |
| `gridLayout` | string |  | `fixedCount` |  |
| `gridRowHeightFixed` | number |  |  |  |
| `gridRowHeightMode` | string |  | `fixed` |  |
| `gridRowHeightRatio` | number |  |  |  |
| `hover-highlight` | boolean |  |  |  |
| `independentYScales` | boolean \| object |  |  |  |
| `label-format` | string |  | `auto` |  |
| `legend-offset-x` | number |  |  |  |
| `legend-offset-y` | number |  |  |  |
| `opacity` | number |  |  |  |
| `outlines` | boolean |  |  |  |
| `panels` | object |  |  |  |
| `panelSortIndexes` | object |  |  |  |
| `responsive-symbol-size` | boolean |  |  |  |
| `reverse-color-legend` | boolean |  |  |  |
| `shape` | string |  | `fixed` |  |
| `shape-size-version` | number |  |  |  |
| `show-size-legend` | boolean |  |  |  |
| `size` | string |  | `fixed` |  |
| `size-legend-label-format` | string |  | `auto` |  |
| `size-legend-label-position` | string |  | `right` |  |
| `size-legend-position` | string |  | `above` |  |
| `size-legend-title-enabled` | boolean |  |  |  |
| `size-legend-title-position` | string |  | `left` |  |
| `size-legend-title-width` | number |  |  |  |
| `size-legend-type` | string |  | `stacked` |  |
| `size-legend-values-setting` | string |  | `auto` |  |
| `sort` | object |  |  |  |
| `symbol` | object |  |  |  |
| `syncMultipleTooltips` | boolean |  |  |  |
| `x-axis` | object |  |  |  |
| `x-grid-lines` | string |  |  |  |
| `x-pos` | string |  |  |  |
| `xGridLabelAllColumns` | boolean |  |  |  |
| `y-axis` | object |  |  |  |
| `y-grid-lines` | string |  |  |  |
| `y-pos` | string |  | `left` |  |
| `yGridLabelAllColumns` | boolean |  |  |  |

_Generated from Datawrapper's defaultMetadata and 3000 public charts (2026-11-29)._
