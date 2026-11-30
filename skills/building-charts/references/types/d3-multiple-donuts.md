# Multiple donuts (`d3-multiple-donuts`)

Comparing composition across a few groups, one donut per row.

**Data:** First column: group labels (one donut each). Further numeric columns: the slices. The server transposes the data so each row becomes a donut.

```
Region,Online,Store
North,35,65
South,48,52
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
| `color_key` | object | `{"enabled":true,"position":"top","stack":false}` |  | Pie/donut color key: {enabled, position: 'top'\|'bottom'\|'left'\|'right', stack, label_values}. |
| `color-by-column` | boolean | `false` |  | Color bars by a category column (set axes.colors to the column). |
| `color-category` | object | `{"map":{},"categoryLabels":{}}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `donut_center_label` | object | `{"enabled":false,"type":"total","total_text":null,"single_selected_…` |  | Donut center: {enabled, type: 'total'\|'single'\|'custom', total_text, single_selected_row, custom_text}. |
| `donut_hole_size` | number | `50` |  | Donut inner radius in % (default 50). |
| `group` | object | `{"num_slices":5,"text":null}` |  | Group slices into 'Other': {num_slices: maximum number of slices (default 5), text: label}. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `inside_labels` | object | `{"enabled":true}` |  | Labels inside the slices: {enabled}. Text/values via label_text_slices / label_values_slices. |
| `outside_labels` | object |  |  | Labels outside the slices {enabled, edge, color}; turns the color key off. |
| `overlays` | array |  |  | Bar/column overlays: [{id, type: 'value' (one column, e.g. a target) \| 'range' (from/to columns, e.g. a confidence interval), from: '<column>', to: '<column>' (range only; value overlays use `to`), title, color, opacity (0–1), pattern: 'solid'\|'diagonal-up'\|'diagonal-down', labelDirectly, showInColorKey}]. Prefer style.overlays. |
| `pie_size` | object | `{"inside_labels":75}` |  | Pie size: {inside_labels: % of width (default 75), outside_labels: %}. |
| `range-annotations` | array |  |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `show_percent` | boolean | `false` |  | Convert the values to percentages of the total. |
| `slice_order` | string | `"descending"` | `descending`, `ascending`, `original` | Order of slices. |
| `small_multiples` | object | `{"min_col_grid_width":120,"group_value_label":{"enabled":false,"typ…` |  | Multiple pies/donuts: {min_col_grid_width, group_value_label: {enabled, type, total_text}}. |
| `text-annotations` | array |  |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `value-label-format` | string | `"0,0.[00]"` | `0,0.[00]` | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `label_text_slices` | boolean |  |  |  |
| `label_values_slices` | boolean |  |  |  |
| `sort-values` | boolean |  |  |  |
| `number-format` | string |  | `0,0.[00]` |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 2500 public charts (2026-11-29)._
