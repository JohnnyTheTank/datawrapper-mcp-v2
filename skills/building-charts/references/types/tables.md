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
