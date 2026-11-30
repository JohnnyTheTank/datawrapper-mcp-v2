---
name: accessibility-and-publishing
description: Make Datawrapper charts accessible (alt text, color contrast, colorblind-safe palettes, dark mode) and publish, embed and export them correctly (confirmation, embed codes, republishing, PNG/SVG/PDF, quotas). Use before publish_chart or export_chart and when reviewing a chart.
---

# Accessibility and publishing

## Before publishing — checklist

1. **Title** states the finding.
2. **Source** (`source_name`, `source_url`) and **byline** if your organization uses one.
3. **Alt text** (`alt_text` → `describe.aria-description`): screen readers read this instead of the chart.
4. **Readable on mobile**: `preview_chart(width: 360)`.
5. **Dark mode**: `preview_chart(dark: true)`; `style.dark_mode: "auto"` follows the reader's OS.
6. **Colors** distinguishable for colorblind readers and with enough contrast (≥ 3:1 for graphics against the background).
7. **User approved** publishing.

`publish_chart` shows the open checklist items in its confirmation.

## Writing alt text

Two to four sentences: chart type + what it shows + the main finding + notable details. Formula: "{chart type} of {data}, where {the reason it matters}".

> Line chart of unemployment in Germany and France from 2019 to 2021. France's rate stayed between 7 and 9 percent and peaked at 9.0 percent in July 2020. Germany's rose from 3.1 to 4.4 percent during the pandemic and has fallen since.

Do not repeat the title verbatim; do include the numbers the reader would otherwise read off the chart — with alt text set, screen readers skip the chart body (they still read title, description and notes). Maps: state the message, not the shapes. Live-updating charts: write a general alt text and update it when the highlights change. For complex charts enable "Get the data" (`style.footer_buttons: ["get-the-data"]`). The alt text is also indexed by search engines (embeds' `<noscript>` image), so use the words people search for. Other languages inside the text: `<span lang="es">…</span>`.

## Colors

- One accent color + grey works for everyone.
- Avoid red–green as the only distinction; vary lightness too.
- Diverging scales: blue–red or purple–orange are colorblind-safe.
- Never encode meaning in color alone when the order matters — label directly.
- The server warns when two of your colors look alike for colorblind readers, when a sequential scale's lightness is not monotonic and when diverging data has no `center`.
- Transparency: 8-digit hex (`#cc000080` = 50 %).
- Dark mode: `style.dark_mode: "auto"` adapts your colors automatically; `"auto_keep_colors"` keeps them (text and backgrounds still adapt). Only use `auto` if the host site has a dark mode that follows `prefers-color-scheme`; sites with their own light/dark toggle set `?dark=true/false` (or `data-dark`) themselves. Colored HTML in titles is not adapted — use `class="hide-in-dark"`/`"hide-in-light"` variants.
- Color is never the only signal: add direct labels, line dashes (`series_styles`), symbols or patterns, and sort so position tells the same story.
- Complex charts and maps: offer the numbers too — a table next to it, or `style.footer_buttons: ["get-the-data"]`.

## Publishing

- `publish_chart(chart_id)` → the client asks the user for confirmation in a dialog. If the user has already explicitly agreed in the conversation, pass `user_confirmed: true` (no dialog); pass it only after that agreement. Some clients decline dialogs they cannot show — then ask in the chat and call again with the flag.
- Returns the public URL (`https://datawrapper.dwcdn.net/<id>/<version>/`) and the responsive iframe embed code. Other variants and dark/plain versions: see Embedding.
- **Republishing** updates every embed in place (same id; versioned URLs redirect to the latest). Edits are invisible until republished. Republish all charts of one article at about the same time.
- `unpublish_chart` takes it offline: embeds break, auto-published images stop working and the chart leaves the River. `delete_chart` moves to trash (30 days, `restore_charts`).

## Embedding

`get_embed_code(chart_id, variant, flags)` works on published charts and costs no quota:

| variant | when |
|---|---|
| `script` | Recommended when the CMS allows JavaScript: no iframe, faster, better for SEO and pages with many charts. Charts published before 2023-03-03 must be republished first. |
| `responsive` (default) | Iframe plus a small script that adjusts the height — when the CMS blocks custom scripts. Cut-off charts or a gap below them mean the CMS stripped the resize script: use `script` or the oEmbed URL. |
| `iframe` | Fixed height, not responsive — last resort, or with `fitchart` and `height`. |
| `amp` | Google AMP pages (`<amp-iframe>`). |
| `oembed` | Platforms that consume oEmbed; `max_width`/`max_height` scale it. |

Render flags (`flags`): `dark` (true/false/"auto" — "auto" follows the reader's system), `plain` (no title/description/footer, e.g. when the article already has a headline), `static` (no tooltips/hover, links as text — for print-like contexts), `logo` ("on"/"off"), `logo_id`, `transparent` (page background shows through), `fitchart` (fit into a fixed iframe `height`; not for tables, horizontal bars, dot/range/arrow plots), `search` (tables: pre-filled search).

All embeds have a transparent background; if an iframe shows a white box in dark mode, set CSS `color-scheme: dark` on it or a parent.

CMS notes: Medium, Substack, Notion, Google Sites and WordPress (oEmbed plugin) take the plain chart URL (`public_url`); Substack e-mails show a static image. PowerPoint: Datawrapper's "Interactive Visualizations" add-in with the chart URL, or a PNG.

Static images: every publish also creates `full.png`, `plain.png` and `plain_s.png` at `https://datawrapper.dwcdn.net/<id>/…` — for newsletters, RSS, social posts and `<noscript>`/print fallbacks. `get_embed_code` lists them when they exist (no quota). Custom formats (other sizes, SVG/PDF) are set up under Image Publishing in the workspace settings (Pro plans and up).

For developers embedding charts: the page can listen to chart events (clicks, hovers, `vis.rendered`, downloads) via `https://static.dwcdn.net/js/events.js` and `datawrapper.on("bar.click", e => …)`. Webhooks for "chart published/unpublished" are set up in the workspace settings (app.datawrapper.de/settings/integrations), not through the API.

## Exporting

`export_chart(format: "png" | "svg" | "pdf" | "zip")`:

- PNG for social/slides: `width: 1200`, `zoom: 2`; `plain: true` for chart only; `transparent: true` for overlays.
- PDF/SVG for print and editing in Illustrator: `mode: "cmyk"`, `unit: "mm"`, `width: 180`, `full_vector: true` (requires a paid Datawrapper plan). Locator maps: `full_vector` also vectorizes the basemap; tilted maps, basemap labels and 3D buildings stay raster.
- A wider `width` scales the chart but not the text; `zoom` scales everything (sharper PNGs).
- `dark: true`, `theme: "<id>"` render variants without changing the chart.
- `format: "zip"`: index.html plus scripts to host the published chart on your own server; needs a token with the scopes visualization:read and theme:read in addition to chart:read/write.
- Animated GIF: one column per frame (copy_chart per step), export a PNG per frame, stitch them.

## Quotas (Datawrapper API, per workspace and month, free tier)

500 creates · 1,000 publishes · 3,000 exports (previews count as exports). Avoid creating throwaway charts: refine with `update_chart`, use `dry_run`, and re-use previews (they are cached per chart version).

## Organizing and teams

- New charts land in the user's **primary team** (whoami marks it), whose members see the draft at once; `team_id` puts a chart elsewhere, `folder_id` into a folder.
- Do not pass `theme` or `language` unless asked: the team/workspace default (usually the custom theme) applies.
- Read-only members can view, export, get embed codes and comment, but not edit or publish; teams can also disable chart types, basemaps and themes. A 403 usually means one of these.
- Copies get "(Copy)" and stay in the same folder; the trash keeps charts 30 days. Deleting a folder moves its charts and subfolders to the parent (delete_folder does this too).
- Templates: keep a styled template chart, `copy_chart` it and `update_chart` the copy with new data and texts.
- Give every chart a searchable title even when `style.hide_title` hides it (search covers title, description, notes, alt text, id and custom fields).
