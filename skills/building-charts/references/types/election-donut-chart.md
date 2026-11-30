# Election donut (`election-donut-chart`)

Seat distribution in a parliament (half donut).

**Data:** First column: party names. Second column: seats.

```
Party,Seats
SPD,206
CDU/CSU,197
Greens,118
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `labels` | text, date | no | no |
| `slices` | number | yes | no |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `color-category` | object | `{"map":{}}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `group` | object | `{"num_slices":5,"text":null}` |  | Group slices into 'Other': {num_slices: maximum number of slices (default 5), text: label}. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `overlays` | array |  |  | Bar/column overlays: [{id, type: 'value' (one column, e.g. a target) \| 'range' (from/to columns, e.g. a confidence interval), from: '<column>', to: '<column>' (range only; value overlays use `to`), title, color, opacity (0–1), pattern: 'solid'\|'diagonal-up'\|'diagonal-down', labelDirectly, showInColorKey}]. Prefer style.overlays. |
| `range-annotations` | array |  |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `text-annotations` | array |  |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `color-by-column` | boolean |  |  | Color bars by a category column (set axes.colors to the column). |
| `value-label-format` | string |  | `0,0.[00]` | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `color_key` | object |  |  | Pie/donut color key: {enabled, position: 'top'\|'bottom'\|'left'\|'right', stack, label_values}. |
| `donut_center_label` | object |  |  | Donut center: {enabled, type: 'total'\|'single'\|'custom', total_text, single_selected_row, custom_text}. |
| `donut_hole_size` | number |  |  | Donut inner radius in % (default 50). |
| `inside_labels` | object |  |  | Labels inside the slices: {enabled}. Text/values via label_text_slices / label_values_slices. |
| `outside_labels` | object |  |  | Labels outside the slices {enabled, edge, color}; turns the color key off. |
| `pie_size` | object |  |  | Pie size: {inside_labels: % of width (default 75), outside_labels: %}. |
| `show_percent` | boolean |  |  | Convert the values to percentages of the total. |
| `slice_order` | string |  | `descending`, `ascending`, `original` | Order of slices. |
| `small_multiples` | object |  |  | Multiple pies/donuts: {min_col_grid_width, group_value_label: {enabled, type, total_text}}. |
| `number-format` | string | `"0,0.[00]"` | `0,0.[00]` |  |
| `sort-values` | boolean | `true` |  |  |
| `label_text_slices` | boolean |  |  |  |
| `label_values_slices` | boolean |  |  |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 2500 public charts (2026-11-29)._
