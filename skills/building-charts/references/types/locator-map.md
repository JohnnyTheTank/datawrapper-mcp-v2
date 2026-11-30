# Locator map (`locator-map`)

Showing where a few places, routes or areas are (pins, lines, polygons) on a detailed basemap.

**Data:** No table: a list of markers (points with coordinates, lines, areas).

```
{"markers":[{"type":"point","title":"Brandenburger Tor","lat":52.5163,"lon":13.3777}]}
```

## `style` fields

The fields of `style` (create_chart, update_chart) that this type supports; other fields are ignored with a warning.

| Field | Type | Description |
|---|---|---|
| `dark_mode` | "auto" \| "auto_keep_colors" \| "light" | 'auto' follows the reader's OS dark mode (colors adapted); 'auto_keep_colors' too but keeps your colors; 'light' always light. |
| `footer_buttons` | "get-the-data" \| "download-image" \| "download-pdf" \| "download-svg"… | Footer links shown under the chart (others are hidden). |
| `hide_title` | boolean | Hide the title but keep it for search (e.g. when the article has a headline). |
| `share_buttons` | boolean | Show social share buttons. |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `compass` | boolean |  |  | Show a compass. |
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `defaultMapSize` | number |  |  | Default map width in px. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `key` | object |  |  | Locator map legend: {enabled, title, style: 'grid'\|'list', position: 'top'\|'bottom', items: [...]}. |
| `mapLabel` | boolean |  |  | Show place labels of the basemap. |
| `miniMap` | object |  |  | Inset map (choropleth/symbol: {enabled, type: 'globe'\|'region', position, size, innerBorders}; locator map: {enabled, opt: 'globe', position, size} — region/boundary insets are editor-only and cannot be set via the API). Prefer map.mini_map. |
| `projection` | string |  | `mercator`, `globe` | Locator map projection. |
| `scale` | boolean |  |  | Show a scale bar. |
| `scaleUnit` | string |  | `metric`, `imperial` | Scale bar unit. |
| `style` | string |  | `dw-light`, `dw-earth`, `dw-white`, `dw-white-invert` | Basemap style. |
| `view` | object |  |  | Locator map view: {center: [lon, lat], zoom (0–16), height (map height as % of width, e.g. 75), pitch, bearing}. Use `markers` + automatic fitting instead of hand-tuning. |
| `visibility` | object |  |  | Layers shown on the locator basemap: {water, green, roads, urban, building, building3d, mountains, glaciers, boundary_country, boundary_state}. |
| `x-grid` | string |  | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `header` | object |  |  | Header styling: {style: {bold, italic, fontSize, color, background}, borderTop, borderBottom}. |
| `y-grid` | string |  | `on`, `off`, `ticks` | Horizontal grid lines. |
| `y-grid-labels` | string |  | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `overlays` |  |  |  | Bar/column overlays: [{id, type: 'value' (one column, e.g. a target) \| 'range' (from/to columns, e.g. a confidence interval), from: '<column>', to: '<column>' (range only; value overlays use `to`), title, color, opacity (0–1), pattern: 'solid'\|'diagonal-up'\|'diagonal-down', labelDirectly, showInColorKey}]. Prefer style.overlays. |
| `range-annotations` |  |  |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `text-annotations` |  |  |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `locked` | boolean |  |  |  |
| `highlightRegion` | boolean |  |  |  |
| `maxMountainsPitch` | number |  |  |  |
| `searchPlace` | string |  |  |  |
| `upload` | object |  |  |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 2500 public charts (2026-11-29)._
