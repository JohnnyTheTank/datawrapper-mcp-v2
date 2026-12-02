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
| `legend.enabled` | boolean | Default true. |
| `legend.title` | string | Legend title (maps, tables), e.g. 'Unemployment rate in %'. |
| `legend.position` | string | Maps: above \| below \| inside-left-top \| inside-right-top \| inside-left-bottom \| inside-right-bottom. Tables: above \| below. Pies: top \| bottom \| left \| right. |
| `legend.labels` | "ranges" \| "ruler" \| "custom" | Maps/tables: label style. |
| `legend.custom_labels` | string[] | Maps/tables: one label per step. |
| `legend.orientation` | "horizontal" \| "vertical" | Maps: legend direction. |
| `legend.reverse` | boolean |  |
| `legend.interactive` | boolean | Maps/tables: highlight regions on hover over the legend. |
| `color_scale` | {palette, colors, mode, breaks, interpolation, quantile_classes, st… | Choropleth/symbol maps and table heatmaps: color gradient. Steps suit reading off values, a continuous scale shows the overall pattern; breaks 'quantiles' bring out the regional pattern, 'equidistant' the outliers; values around a midpoint (0, an average) take `center` with a diverging palette. |
| `color_scale.palette` | number | Index of a theme gradient (see list_themes). |
| `color_scale.colors` | string[] | Custom gradient from low to high, e.g. ['#fee8c8','#e34a33']. |
| `color_scale.mode` | "continuous" \| "steps" |  |
| `color_scale.breaks` | "equidistant" \| "quantiles" \| "natural" \| "pretty" \| "rounded" \| nu… | How step breaks are computed, or your own break values, e.g. [0, 5, 10, 20] (inner boundaries; implies mode 'steps'). |
| `color_scale.interpolation` | "linear" \| "natural" \| "quantiles" | Continuous scales: spread colors evenly (linear) or to stress high values (natural/quantiles). |
| `color_scale.quantile_classes` | number | With interpolation 'quantiles': 2 = median, 4 = quartiles, 5 = quintiles (default), 10 = deciles. |
| `color_scale.steps` | number |  |
| `color_scale.min` | number |  |
| `color_scale.max` | number |  |
| `color_scale.center` | number | Midpoint for diverging scales. |
| `dark_mode` | "auto" \| "auto_keep_colors" \| "light" | 'auto' follows the reader's OS dark mode (colors adapted); 'auto_keep_colors' too but keeps your colors; 'light' always light. |
| `footer_buttons` | "get-the-data" \| "download-image" \| "download-pdf" \| "download-svg"… | Footer links shown under the chart (others are hidden). |
| `flags` | boolean \| "4x3" \| "1x1" \| "circle" | Replace two-letter ISO codes in colons (:de:, :jp:) anywhere in labels with flags (bars, dot/range/arrow plots; tables: first column unless table.flags). Country names are not replaced. |
| `table` | {bars, sparklines, flags, hide_on_mobile, cell_colors, min_width, h… | Tables: mini bars, sparklines, flags, mobile columns, search and pagination. |
| `table.bars` | string[] | Columns shown as mini bar charts. |
| `table.sparklines` | {columns, type, title} | Columns (e.g. one per year) drawn as a tiny chart in the first of them. |
| `table.flags` | string[] | Columns with :de:-style codes shown as flags. |
| `table.hide_on_mobile` | string[] |  |
| `table.cell_colors` | {…} | Color the cells of a column by the categories of another column, e.g. {'Change': {by: 'Trend', text: {down: '#c71e1d'}, background: {down: '#f9d6d5'}}} (party colors, status cells). |
| `table.min_width` | {…} | Minimum column width in px. |
| `table.heatmap` | {hide_values, value_tooltips} | With style.color_scale: hide cell values (show them in tooltips). |
| `table.markdown` | boolean | Render **bold**, [links](…), ![images](…) and ^small^ in cells. |
| `table.search` | boolean |  |
| `table.per_page` | number | Rows per page (turns pagination on). |
| `table.sticky_first_column` | boolean |  |
| `table.merge_empty_headers` | boolean | Merge columns with an empty header into the column to their left (double headers). |
| `table.rows` | {row, pin, bold, italic, color, background, size, border_top, borde… | Row styles: pinned rows, section headers, highlighted rows, separators. |
| `table.columns` | {…} | Column styles: alignment, fixed width, bold, sorting, separators. |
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
| `sortBy` | string |  | `one_way_promo_miles` | Column name to sort by initially. |
| `firstRowIsHeader` | boolean | `false` |  |  |
| `showHeader` | boolean | `true` |  |  |
| `chart-type-set` | boolean |  |  |  |
| `noHeader` | boolean | `false` |  |  |
| `label-margin` | number |  |  |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 2500 public charts (2026-12-02)._
