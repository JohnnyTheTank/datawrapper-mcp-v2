---
name: accessibility-and-publishing
description: Make Datawrapper charts accessible (alt text, color contrast, colorblind-safe palettes, dark mode) and publish, embed and export them correctly (confirmation, embed codes, republishing, PNG/SVG/PDF, quotas). Use before publish_chart or export_chart and when reviewing a chart.
---

# Accessibility and publishing

## Before publishing — checklist

1. **Title** states the finding.
2. **Source** (`source_name`, `source_url`) and **byline** if your organisation uses one.
3. **Alt text** (`alt_text` → `describe.aria-description`): screen readers read this instead of the chart.
4. **Readable on mobile**: `preview_chart(width: 360)`.
5. **Dark mode**: `preview_chart(dark: true)`; `style.dark_mode: "auto"` follows the reader's OS.
6. **Colors** distinguishable for colorblind readers and with enough contrast (≥ 3:1 for graphics against the background).
7. **User approved** publishing.

`publish_chart` shows the open checklist items in its confirmation.

## Writing alt text

Two to four sentences: chart type + what it shows + the main finding + notable details.

> Line chart of unemployment in Germany and France from 2019 to 2021. France's rate stayed between 7 and 9 percent and peaked at 9.0 percent in July 2020. Germany's rose from 3.1 to 4.4 percent during the pandemic and has fallen since.

Do not repeat the title verbatim; do include the numbers the reader would otherwise read off the chart. For complex charts enable "Get the data" (`style.footer_buttons: ["get-the-data"]`).

## Colors

- One accent color + grey works for everyone.
- Avoid red–green as the only distinction; vary lightness too.
- Diverging scales: blue–red or purple–orange are colorblind-safe.
- Never encode meaning in color alone when the order matters — label directly.
- Datawrapper's `dark-mode-invert` adapts custom colors in dark mode automatically.

## Publishing

- `publish_chart(chart_id)` → the client asks the user for confirmation (or, without a confirmation dialog, the model must pass `user_confirmed: true` only after the user explicitly agreed).
- Returns the public URL (`https://datawrapper.dwcdn.net/<id>/<version>/`) and the **responsive iframe embed code** — use that one; it resizes with the content.
- **Republishing** updates every embed in place (same URL). Edits are invisible until republished.
- `unpublish_chart` takes it offline (embeds break). `delete_chart` moves to trash (30 days, `restore_charts`).

## Exporting

`export_chart(format: "png" | "svg" | "pdf")`:

- PNG for social/slides: `width: 1200`, `zoom: 2`; `plain: true` for chart only; `transparent: true` for overlays.
- PDF/SVG for print and editing in Illustrator: `mode: "cmyk"`, `unit: "mm"`, `width: 180`, `full_vector: true` (requires a paid Datawrapper plan).
- `dark: true`, `theme: "<id>"` render variants without changing the chart.

## Quotas (Datawrapper API, per workspace and month, free tier)

500 creates · 1,000 publishes · 3,000 exports (previews count as exports). Avoid creating throwaway charts: refine with `update_chart`, use `dry_run`, and re-use previews (they are cached per chart version).
