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

- `align` is the anchor of the text box: `bc` (bottom-center) sits _above_ the point, `tc` below, `ml` to the right, `mr` to the left.
- `dx`/`dy` shift in pixels; with an offset set `arrow: true` to draw a connector to the point.
- `width` is % of chart width (default 20) — shorten text rather than widening.
- On small screens text annotations fall back to footnotes (`mobile: "fallback"`, default); use `mobile: "hide"` for decorative ones.
- **Bar charts** have a horizontal value axis: `x` = value, `y` = the category label of the row.

### Dates on the x axis

Pass ISO dates (`2020-03-15`), months (`2020-03`), years (`2020`) or quarters (`2020 Q2`); the server converts them to Datawrapper's `YYYY/MM/DD` positions.

## Highlighting

`style.highlight: ["Germany"]` keeps the named series (lines, columns, area) or categories (bars, pies) in color and greys the others. Combine with `series_colors` for a specific accent color. This is the single most effective design move: **one accent color, everything else grey.**

Scatter plots: `highlight` also labels those points.

## Removing or replacing

- Replace all: `update_chart(annotations: [...], annotation_mode: "replace")`.
- Remove all: `update_chart(unset: ["visualize.text-annotations", "visualize.range-annotations"])`.
- Inspect current ones: `get_chart(include: ["metadata"])`.

## Raw format (expert)

Text annotation: `{id, text, position: {x, y, yAxis: "y"}, dx, dy, align, width, size, bold, italic, color, bg, showMobile, showDesktop, mobileFallback, connectorLine: {enabled, type, arrowHead, ...}}`.
Range annotation: `{id, type: "x"|"y", display: "range"|"line", color, opacity (0–100), strokeWidth 1–3, strokeType, position: {x0, x1, y0, y1}}`.
