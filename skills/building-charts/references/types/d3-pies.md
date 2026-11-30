# Pie chart (`d3-pies`)

Parts of a whole with 2–5 clearly different shares that sum to 100%.

**Avoid when:** More than ~6 slices or similar-sized slices (use bars).

**Data:** First column: slice labels. Second column: numeric shares.

```
Answer,Share
Yes,62
No,30
Don't know,8
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `labels` | text, date | no | no |
| `slices` | number | no | no |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `color_key` | object | `{"enabled":true,"position":"top","stack":false,"label_values":false}` |  | Pie/donut color key: {enabled, position: 'top'\|'bottom'\|'left'\|'right', stack, label_values}. |
| `color-by-column` | boolean | `false` |  | Color bars by a category column (set axes.colors to the column). |
| `color-category` | object | `{"map":{},"categoryLabels":{}}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `donut_center_label` | object |  |  | Donut center: {enabled, type: 'total'\|'single'\|'custom', total_text, single_selected_row, custom_text}. |
| `group` | object | `{"num_slices":5,"text":null}` |  | Group slices into 'Other': {num_slices: maximum number of slices (default 5), text: label}. |
| `inside_labels` | object | `{"enabled":true}` |  | Labels inside the slices: {enabled}. Text/values via label_text_slices / label_values_slices. |
| `outside_labels` | object | `{"enabled":false,"edge":false,"color":false}` |  | Labels outside the slices {enabled, edge, color}; turns the color key off. |
| `overlays` | array |  |  | Bar/column overlays: [{id, type: 'value' (one column, e.g. a target) \| 'range' (from/to columns, e.g. a confidence interval), from: '<column>', to: '<column>' (range only; value overlays use `to`), title, color, opacity (0–1), pattern: 'solid'\|'diagonal-up'\|'diagonal-down', labelDirectly, showInColorKey}]. Prefer style.overlays. |
| `pie_size` | object | `{"inside_labels":75,"outside_labels":50}` |  | Pie size: {inside_labels: % of width (default 75), outside_labels: %}. |
| `range-annotations` | array |  |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `show_percent` | boolean | `false` |  | Convert the values to percentages of the total. |
| `slice_order` | string | `"descending"` | `descending`, `ascending`, `original` | Order of slices. |
| `small_multiples` | object |  |  | Multiple pies/donuts: {min_col_grid_width, group_value_label: {enabled, type, total_text}}. |
| `text-annotations` | array |  |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `value-label-format` | string | `"0,0.[00]"` | `0,0.[00]` | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `donut_hole_size` | number |  |  | Donut inner radius in % (default 50). |
| `label_text_slices` | boolean | `true` |  |  |
| `label_values_slices` | boolean | `true` |  |  |
| `chart-type-set` | boolean |  |  |  |
| `label-margin` | number |  |  |  |
| `rotation_angle` | number |  |  |  |
| `sort-values` | boolean |  |  |  |
| `number-format` | string |  | `0,0.[00]` |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 2500 public charts (2026-11-29)._
