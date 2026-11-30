# Range plot (`d3-range-plot`)

Showing the gap/range between two values per category (min–max, before–after, gender gaps).

**Data:** First column: labels. Two numeric columns: start and end.

```
Job,Women,Men
Nurse,41,45
Engineer,62,70
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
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
| `base-color` | number \| string | `0` | `0`, `#c4c4c4`, `#c71e1d`, `#cecece` | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `custom-grid-lines` | string | `""` |  | Comma-separated values where vertical grid lines are drawn. |
| `custom-range` | array | `["",""]` |  | Value axis range [min, max] for bar charts; '' = auto. |
| `fixed-range-color` | string | `"#cccccc"` | `#cccccc`, `#c4c4c4`, `#2e2e2e`, `#cecece` | Range line color with range-color 'fixed'. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `group-by-column` | boolean | `false` |  | Group bars by a column (set axes.groups). |
| `highlight-range` | boolean | `false` |  | Dot plots: draw the range between the dots. |
| `label-alignment` | string | `"left"` | `left`, `right`, `direct` | Category label alignment. 'direct' (range/arrow plots) puts labels next to the ranges. |
| `overlays` | array |  |  | Bar/column overlays: [{id, type: 'value' (one column, e.g. a target) \| 'range' (from/to columns, e.g. a confidence interval), from: '<column>', to: '<column>' (range only; value overlays use `to`), title, color, opacity (0–1), pattern: 'solid'\|'diagonal-up'\|'diagonal-down', labelDirectly, showInColorKey}]. Prefer style.overlays. |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `range-color` | string | `"fixed"` | `fixed`, `gradient`, `highest` | Range plots: color of the range line. |
| `range-ends` | object | `{"enabled":true,"shape":"circle"}` |  | Range plots: end markers {enabled, shape: 'circle'\|'line'}. |
| `range-extent` | string | `"nice"` | `nice`, `custom`, `data` | Axis extent. |
| `range-value-labels` | string | `"start"` | `start`, `end`, `both`, `diff`, `change` | Which values range/arrow plots label. |
| `replace-flags` | object | `{"enabled":false,"style":"4x3"}` |  | Replace two-letter ISO codes in colons (:de:, :jp:) in labels with flag icons; country names are not replaced: {enabled: bool, style: '4x3'\|'1x1'\|'circle'}. |
| `reverse-order` | boolean | `false` |  | Reverse the order of bars/rows. |
| `show-color-key` | boolean | `false` |  | Show a color legend (key) above the chart. |
| `show-group-labels` | boolean | `true` |  | Show group headings when bars are grouped. |
| `show-value-labels` | boolean | `true` |  | Show value labels (bars, dot/range/arrow plots). Column charts use valueLabels.show instead. |
| `sort-range` | object | `{"enabled":false,"by":"start"}` |  | Sort rows: {enabled, by: 'start'\|'end'\|'diff'\|'change'}. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `tick-position` | string | `"bottom"` | `top`, `bottom` | Axis tick position. |
| `value-label-format` | string | `"0,0.[00]"` | `0,0.[00]`, `0%`, `1,000` | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `color-category` | object |  |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `color-by-column` | boolean |  |  | Color bars by a category column (set axes.colors to the column). |
| `stack-color-legend` | boolean |  |  | Stack legend items vertically instead of inline. |
| `thick-arrows` | boolean |  |  | Thicker arrows in arrow plots. |
| `legendType` | string | `"labelFirstRange"` | `labelFirstRange` | Range plots: 'labelFirstRange' labels the first range instead of a key. |
| `axis-label-format` | string \| null | `null` |  | Axis label format. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `base-color2` | number \| string | `3` | `3`, `#c71e1d`, `#fa8c00` |  |
| `date-label-format` | string | `"YYYY"` | `YYYY` |  |
| `chart-type-set` | boolean |  |  |  |
| `label-margin` | number |  |  |  |
| `text-annotations[]` | object |  |  |  |
| `valueLabelFormatPercentage` | string | `"0.[0]%"` | `0.[0]%` |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 2500 public charts (2026-11-29)._
