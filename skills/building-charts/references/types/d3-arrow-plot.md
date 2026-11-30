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
| `custom-grid-lines` | string | `""` |  | Comma-separated values where vertical grid lines are drawn. |
| `custom-range` | array | `["",""]` |  | Value axis range [min, max] for bar charts; '' = auto. |
| `group-by-column` | boolean | `false` |  | Group bars by a column (set axes.groups). |
| `label-alignment` | string | `"left"` | `left`, `right`, `direct` | Category label alignment. 'direct' (range/arrow plots) puts labels next to the ranges. |
| `overlays` | array |  |  | Bar/column overlays: [{id, type: 'value' (one column, e.g. a target) \| 'range' (from/to columns, e.g. a confidence interval), from: '<column>', to: '<column>' (range only; value overlays use `to`), title, color, opacity (0–1), pattern: 'solid'\|'diagonal-up'\|'diagonal-down', labelDirectly, showInColorKey}]. Prefer style.overlays. |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `range-extent` | string | `"nice"` | `nice`, `custom`, `data` | Axis extent. |
| `range-value-labels` | string | `"start"` | `start`, `end`, `both`, `diff`, `change` | Which values range/arrow plots label. |
| `replace-flags` | object | `{"enabled":false,"style":"4x3"}` |  | Replace two-letter ISO codes in colons (:de:, :jp:) in labels with flag icons; country names are not replaced: {enabled: bool, style: '4x3'\|'1x1'\|'circle'}. |
| `reverse-order` | boolean | `false` |  | Reverse the order of bars/rows. |
| `show-color-key` | boolean | `false` |  | Show a color legend (key) above the chart. |
| `show-group-labels` | boolean | `true` |  | Show group headings when bars are grouped. |
| `show-value-labels` | boolean | `true` |  | Show value labels (bars, dot/range/arrow plots). Column charts use valueLabels.show instead. |
| `sort-range` | object | `{"enabled":false,"by":"start"}` |  | Sort rows: {enabled, by: 'start'\|'end'\|'diff'\|'change'}. |
| `stack-color-legend` | boolean | `false` |  | Stack legend items vertically instead of inline. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `thick-arrows` | boolean | `false` |  | Thicker arrows in arrow plots. |
| `tick-position` | string | `"bottom"` | `top`, `bottom` | Axis tick position. |
| `value-label-format` | string | `"0,0.[00]"` | `0%`, `0,0.[00]` | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `show-arrow-key` | boolean | `false` |  | Arrow plots: label the first arrow with the column names (start → end). |
| `fixed-range-color` | string |  |  | Range line color with range-color 'fixed'. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `axis-label-format` | null | `null` |  | Axis label format. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `date-label-format` | string | `"YYYY"` | `YYYY` |  |
| `valueLabelFormatPercentage` | string | `"0.[0]%"` | `0.[0]%` |  |
| `custom-colors` | object |  |  |  |
| `base-color2` | number |  |  |  |

_Generated from Datawrapper's defaultMetadata and 2500 public charts (2026-11-29)._
