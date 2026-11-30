# Table (`tables`)

Exact values, many columns, look-ups, searchable lists; heatmaps, mini bars and sparklines inside cells.

**Data:** Any table with a header row. Each column becomes a table column.

```
Country,Capital,Population
France,Paris,68
Italy,Rome,59
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `columns` | text, date, number | yes | no |

## `style` fields

The fields of `style` (create_chart, update_chart) that this type supports; other fields are ignored with a warning.

| Field | Type | Description |
|---|---|---|
| `highlight` | string[] | Series (column names) or categories (row labels) to highlight; everything else turns grey. One to three highlighted items keep a chart with many series readable. |
| `sort` | "desc" \| "asc" \| "none" | Sort bars/columns/ranges/slices/table rows by value. |
| `sort_by` | string | Tables and grouped/stacked/split bars: column to sort by. Arrow/range/dot plots: 'start'\|'end'\|'difference'\|'change'. Small multiples: also 'range'\|'title'. |
| `number_format` | string | numeral.js format for values, e.g. '0,0', '0.0', '0.[00]', '0%' (adds a % sign; values are not multiplied — 0–1 shares also need number_divisor: -2), '0.0a' (1.2k). |
| `number_prepend` | string | Text before numbers, e.g. '$' or '€ '. |
| `number_append` | string | Text after numbers, e.g. ' %' or ' Mio.'. |
| `number_divisor` | number | Divide values by 10^n before display: 3 = thousands, 6 = millions, 9 = billions, -2 = multiply by 100. |
| `number_columns` | string[] | Columns the number format applies to (default: all numeric columns). |
| `legend` | boolean \| {enabled, title, position, labels, custom_labels, orienta… | Show the color key / legend (true/false), or an object with title, position and labels. Column and line charts: false labels series directly. |
| `color_scale` | {palette, colors, mode, breaks, interpolation, quantile_classes, st… | Choropleth/symbol maps and table heatmaps: color gradient. Steps suit reading off values, a continuous scale shows the overall pattern; breaks 'quantiles' bring out the regional pattern, 'equidistant' the outliers; values around a midpoint (0, an average) take `center` with a diverging palette. |
| `dark_mode` | "auto" \| "auto_keep_colors" \| "light" | 'auto' follows the reader's OS dark mode (colors adapted); 'auto_keep_colors' too but keeps your colors; 'light' always light. |
| `footer_buttons` | "get-the-data" \| "download-image" \| "download-pdf" \| "download-svg"… | Footer links shown under the chart (others are hidden). |
| `flags` | boolean \| "4x3" \| "1x1" \| "circle" | Replace two-letter ISO codes in colons (:de:, :jp:) anywhere in labels with flags (bars, dot/range/arrow plots; tables: first column unless table.flags). Country names are not replaced. |
| `table` | {bars, sparklines, flags, hide_on_mobile, cell_colors, min_width, h… | Tables: mini bars, sparklines, flags, mobile columns, search and pagination. |
| `hide_title` | boolean | Hide the title but keep it for search (e.g. when the article has a headline). |
| `share_buttons` | boolean | Show social share buttons. |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `pagination` | object | `{"enabled":true,"position":"top"}` |  | {enabled, position: 'top'\|'bottom'}. |
| `perPage` | number | `20` |  | Rows per page when pagination is enabled. |
| `searchable` | boolean | `false` |  | Show a search box above the table. |
| `sortTable` | boolean | `false` |  | Sort the table initially by sortBy. |
| `striped` | boolean | `false` |  | Zebra-striped rows. |
| `columns` | object | `{}` |  | Per-column table settings keyed by column name: {'<col>': {alignment: 'auto'\|'left'\|'center'\|'right', alignmentVertical, width (share 0–1), fixedWidth, minWidth (px), format (number format), append, prepend, showAsBar, barColor, barColorNegative, barStyle: 'normal'\|'slim', barNoBackground, barRangeMin/Max, heatmap: {enabled}, sparkline: {enabled, type: 'line'\|'columns', color, colorNeg, height, stroke, area, dotFirst, dotLast, rangeMin, rangeMax, title, format}, replaceFlags, flagStyle: '4x3'\|'1x1'\|'circle', showOnMobile, showOnDesktop, sortable, style: {bold, italic, underline, color, background, fontSize}, borderLeft, borderRight, customColor, customColorBy, customColorText, customColorBackground}}. Prefer style.table. |
| `firstColumnIsSticky` | boolean | `false` |  | Keep the first column visible when scrolling horizontally. |
| `header` | object | `{"style":{"bold":true,"italic":false,"fontSize":1.1},"borderTop":"n…` |  | Header styling: {style: {bold, italic, fontSize, color, background}, borderTop, borderBottom}. |
| `heatmap` | object | `{"map":{},"mode":"continuous","stops":"equidistant","interpolation"…` |  | Table heatmap color scale (same structure as colorscale, plus hideValues and valueTooltips); enable per column with columns['<col>'].heatmap = {enabled: true}. |
| `legend` | object | `{"enabled":false,"reverse":false,"interactive":false,"titleEnabled"…` |  | Table heatmap legend: {enabled, title, titleEnabled, position: 'above'\|'below', labels, customLabels, labelFormat}. |
| `markdown` | boolean | `false` |  | Render Markdown in cells: **bold**, _italic_, [link](url), ![image](url), ^small^, ~~~ line. |
| `mergeEmptyCells` | boolean | `false` |  | Merge cells with an empty header into the column to their left (double headers). |
| `mobileFallback` | boolean | `false` |  | Show a stacked card layout below 450 px width. |
| `overlays` | array |  |  | Bar/column overlays: [{id, type: 'value' (one column, e.g. a target) \| 'range' (from/to columns, e.g. a confidence interval), from: '<column>', to: '<column>' (range only; value overlays use `to`), title, color, opacity (0–1), pattern: 'solid'\|'diagonal-up'\|'diagonal-down', labelDirectly, showInColorKey}]. Prefer style.overlays. |
| `range-annotations` | array |  |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `rows` | object | `{}` |  | Per-row styling keyed 'row-<index>' (0-based data row): {'row-0': {style: {bold, italic, color, background, fontSize}, sticky, stickTo: 'top', moveRow, moveTo, borderTop, borderBottom, borderTopColor, borderBottomColor, format, overrideFormat}}. moveTo ('top'\|'bottom') only moves the row with moveRow: true (verified live). Prefer style.table.rows. |
| `showRank` | boolean | `false` |  | Show a rank number column. |
| `sortDirection` | string | `"desc"` | `asc`, `desc` | Initial sort direction. |
| `text-annotations` | array |  |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `compactMode` | boolean | `false` |  | Reduce row height. |
| `sortBy` | string |  |  | Column name to sort by initially. |
| `firstRowIsHeader` | boolean | `false` |  |  |
| `showHeader` | boolean | `true` |  |  |
| `chart-type-set` | boolean |  |  |  |
| `noHeader` | boolean | `false` |  |  |
| `label-margin` | number |  |  |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 2500 public charts (2026-11-29)._
