---
name: annotations-and-highlights
description: Add context to Datawrapper charts — text annotations, shaded ranges, reference lines and highlighting — so readers get the point. Use when a chart needs explanation (events, thresholds, outliers) or when the user asks to label, mark or emphasise something.
---

# Annotations and highlights

Annotations turn a chart into an explanation. Use them for **events** (lockdown, election), **thresholds** (target, average, legal limit), and **outliers** worth naming. One to three annotations per chart; more becomes clutter.

## The `annotations` field

Works in `create_chart` and `update_chart` (appended by default).

```json
"annotations": [
  {"type": "range", "axis": "x", "from": "2020-03", "to": "2020-06", "label": "First lockdown"},
  {"type": "line",  "axis": "y", "at": 2, "label": "ECB target 2 %", "style": "dashed"},
  {"type": "text",  "text": "Record high", "x": "2022-10", "y": 10.6, "align": "bc", "dy": -10}
]
```

- **range** — shaded band. `axis: "x"` for a period, `axis: "y"` for a value band. `opacity` 0–100.
- **line** — reference line at one value (`axis: "y"` horizontal, `axis: "x"` vertical).
- **text** — a label at data coordinates. `x` is a date/number/category, `y` a value.
- `label` on range/line creates a matching text annotation (Datawrapper range annotations have no text of their own); the server anchors it at the start of the range / left end of the line.

### Positioning text

- **Anchor at the true data value** (`x`/`y` of the point) and move the text with `dx`/`dy` (pixels; negative `dy` = up). Never fake the position (y: 10.35): it drifts when the chart height changes.
- `align` is the anchor of the text box: `bc` (bottom-center) sits _above_ the point, `tc` below, `ml` to the right, `mr` to the left.
- With an offset, `arrow: true` draws a connector from the text to the point (x/y is the arrow's end). Style it: `arrow: {curve: "curveRight", head: "triangle", circle: true}` (a circle marks the point; its size is fixed in px).
- `width` is % of chart width (default 20) — shorten text rather than widening. `underline: true`, `background: true` (halo for text over lines).
- On small screens text annotations fall back to footnotes (`mobile: "fallback"`, default); `mobile: "hide"` shows one on desktop only, `mobile: "only"` on phones only — pair a long desktop text with a short mobile copy. Ranges and reference lines take `mobile: "hide"` / `"only"` too (with their label).
- **Bar, dot, range and arrow plots** have a horizontal value axis: `x` = value, `y` = the category label of the row; they take vertical ranges/lines only (`axis: "x"`).
- Axis title trick (Datawrapper has no axis titles): a text annotation at the top tick, `align: "tl"`, small negative `dy`, `background: true` — e.g. "Unemployment in %".

### Ranges and lines

- Shaded ranges: very light (`opacity` 10–25) so the data stays on top; lines may be darker. Layering: ranges sit behind the data, lines above, text on top.
- `pattern: "diagonal-up"` stripes mark forecasts and provisional data (convention: stripes = not final).
- Small multiples: `plot` puts an annotation into one panel.

### Dates on the x axis

Pass ISO dates (`2020-03-15`), months (`2020-03`), years (`2020`) or quarters (`2020 Q2`); the server converts them to Datawrapper's `YYYY/MM/DD` positions.

## Highlighting

`style.highlight: ["Germany"]` keeps the named series (lines, columns, area) or categories (bars, pies) in color and greys the others. Combine with `series_colors` for a specific accent color. This is the single most effective design move: **one accent color, everything else grey.**

What highlighting does natively per type:

- Lines/areas: the series keeps its color, others turn grey.
- Single-series bars, columns, pies, arrow plots: the category is colored, the rest grey.
- Grouped/stacked/split bars, bullet bars and range plots: the row label turns **bold** (grouped bars also fade the other rows); colors stay per series.
- Dot plots: highlight a **column** (e.g. "2020"); the other dots turn grey and the highlighted ones get value labels.
- Scatter plots: highlighted points are colored and labelled; `style.labels.always` labels points without greying the rest.

## Color key in the title

With one to three colors, explain them in the title or description instead of a legend (`legend: false`):

- Colored words: `<b style="color:#c71e1d">women</b>` vs `<b style="color:#1d81a2">men</b>`.
- Light colors: background + white text, `<b style="background:#f6c344;color:#fff;padding:1px 4px">…</b>`.
- More than two colors or pale ones: underline, `<b style="border-bottom:3px solid #09bb9f">…</b>`.
- Swatches in the description: `<b style="border-right:18px solid #c71e1d"></b> 50 to 99<br>`.
- Text that only makes sense in light or dark mode: `class="hide-in-dark"` / `"hide-in-light"`.

## Removing or replacing

- Replace all: `update_chart(annotations: [...], annotation_mode: "replace")`.
- Remove all: `update_chart(unset: ["visualize.text-annotations", "visualize.range-annotations"])`.
- Inspect current ones: `get_chart(include: ["metadata"])`.

## Raw format (expert)

Text annotation: `{id, text, position: {x, y, yAxis: "y"}, dx, dy, align, width, size, bold, italic, color, bg, showMobile, showDesktop, mobileFallback, connectorLine: {enabled, type, arrowHead, ...}}`.
Range annotation: `{id, type: "x"|"y", display: "range"|"line", color, opacity (0–100), strokeWidth 1–3, strokeType, position: {x0, x1, y0, y1}}`.
