# Changelog — Datawrapper MCP V2

## 1.2.0 — 2026-11-29

Aligned with every page of datawrapper.de/developer. Each feature was checked against the live API (round-trips, rendered previews, embeds in a browser) before it was built; where the API behaves differently from the docs, the server follows the API.

### New tools (28 instead of 22)

- **`get_embed_code`**: responsive iframe, fixed iframe, script embed (web component), Google AMP and oEmbed, with render flags (`dark` true/false/auto, `plain`, `static`, `logo`, `transparent`, `fitchart`, `search`) and the share URL. Uses no quota. Notes flags a chart type ignores, and that the script embed has a transparent background (dark mode needs a dark page).
- **`update_folder`** (rename, move under another folder, to the root or into a team), **`copy_folder`** (with subfolders and charts), **`delete_folder`** (with confirmation; says beforehand that subfolders are deleted and charts move to the root, which is what the API does).
- **`get_comments`** and **`add_comment`** (with confirmation): comment threads from the Datawrapper editor. Author emails are never returned. Chart headers show the number of open comments; the `review_chart` prompt reads them.

### Maps

- **Arrow markers** on locator maps (`type: "arrow"`): thin line arrows and thick flow arrows (gradient, taper), with `curve` from −1 to 1. Datawrapper's `curve.angle` is the apex angle at the control point (180 = straight, small values loop off the map), not a bend in degrees; `curve` maps onto it, positive bends to the right of the travel direction, and the fitted view includes the bulge.
- Locator map `map.view` (`bearing`, `pitch`, `center`, `zoom`), `map.layers` (incl. `building3d`), `compass`, `scale_bar` and `legend` (key with icon items).
- **Custom basemaps**: `map.topojson` + `map.key_attr` for choropleths on your own regions. Validated locally (GeoJSON is rejected with a conversion hint, keys are checked against the data) and rings are rewound with d3-geo's spherical area — wrongly wound files otherwise render as a filled globe.

### Data, export, publish, search

- `data.external_metadata_url`: live titles/descriptions from a JSON file (its values override the chart's).
- `export_chart` uses the async export for PDF/SVG and PNGs wider than 2000 px (polls `425 Too Early`), with a sync fallback; new `ligatures` and `logo_id`. The paid-plan hint also covers async PDF/SVG.
- `publish_chart`: `notify_webhooks: false` publishes without calling the workspace webhooks.
- `copy_chart`: `chart_ids` copies up to 100 charts at once (also into another team) via `POST /charts/copy`; sources are matched by `forkedFrom`.
- `search_charts`: `recent: edited | published | viewed`; the `type` filter scans up to 500 charts (the API has no type filter) and `next_offset` resumes after the last hit.

### Fixes

- **No duplicate charts after network errors**: a POST is only retried when the connection was never made (it may already have created a chart and used quota).

### Not added

- `waterfall` and `dual-axis` are listed in the docs but the API rejects them for this account ("Invalid visualization type") and `/visualizations` does not offer them, so they stay unsupported until they can be verified.
- Webhooks are configured in the workspace settings only (no API); interaction events are documented in the publishing skill.

## 1.1.0 — 2026-11-29

Fixes found by building all 25 chart types against the live API, running the full chart lifecycle (publish, republish, unpublish, copy, move, export, delete, restore) and clicking through the MCP App viewer against the real server.

### Charts

- **Multiple pies and donuts draw one pie per row.** Datawrapper draws one pie per column; the data is now transposed (like grouped/stacked columns) and the number format follows to the new columns.
- **Grouped, split, stacked and bullet bars and dot plots show their color key.** API-created charts lack the key Datawrapper's editor turns on, so series could not be told apart.
- `style.highlight` no longer drops `series_colors` (split bars lost their Men/Women colors). Charts that color by series (grouped/split bars and columns, dot plots, lines, multiple pies) highlight series; highlighting rows there, on range plots or on bullet bars now explains why it cannot work instead of doing nothing.
- Bullet bars: the second column is the wide background bar (target), the third the thin bar in front (actual) — docs and example were reversed. New bullet charts get hex colors so both swatches in the key differ; `series_colors` sets them by column name. Range plots: `series_colors` colors start and end dots.
- Range/arrow plots: `sort_by: "difference"` sorts (Datawrapper expects `diff`; it was passed through and ignored). Dot plots sort with `style.sort` (descending by default).
- `style.x_range` sets the value axis of bar, dot, range and arrow plots (it was rejected).
- Multiple line charts: `line_symbols` uses the chart-wide symbol setting (per-line symbols are ignored there). Dot plots and multiple line charts report that they draw no value labels; election donuts no longer warn that value labels are unsupported (they are always on).
- Month or weekday names without a year ("Jan", "Feb", …) stay text. Datawrapper parsed them as dates ("Jan 2026" axis labels) and dropped text annotations positioned on them.
- Pies note when Datawrapper will group slices beyond 5 into "Other".
- Annotations: warnings for text placed above the plot (it overlaps the header) and for arrows whose offset is too small to show; range labels anchor at the top of the band.

### Maps

- **Locator maps: dashed lines and every shape after them render again.** The dash pattern `6,4` is not one of Datawrapper's patterns; the renderer failed on it and skipped the line and all following areas. `dashed` now also accepts `"dotted"`.
- **Symbol maps with lat/lon columns and a basemap** place symbols by coordinates instead of trying to match city names as regions (the call failed).
- Region matching knows common country aliases (UK, USA, Czech Republic/Czechia, Türkiye/Turkey, …), treats `&` as `and` and matches abbreviated basemap names ("Bosnia and Herz."). "UK" is no longer suggested as "Ukraine".

### Tools

- `describe_chart_type` no longer lists options of other chart families for well-sampled types (split bars and donuts showed line-chart options); the skill references shrink accordingly.
- SVG/PDF export on a free plan reports the plan limit instead of "token invalid or revoked".
- Unpublished charts no longer show their dead public URL. `open_in_editor` links the requested editor step; `move_charts` names the target instead of printing JSON; tool texts have no stray blank lines.

### MCP App viewer

- After Publish/Republish the viewer keeps the preview the user chose (mobile/dark) instead of swapping in a default light desktop image.
- `updateModelContext` and `openLink` are only used as the host supports them; failures no longer surface as unhandled errors.
- README: new viewer screenshots of a real chart in light and dark (the dark one now shows a dark chart preview).
- Harness: `?live=<chart_id>` drives the viewer against the local server (every button calls the real tools; the token stays in the Vite process). Host context is passed at construction (no "Not connected" errors).

## 1.0.1 — 2026-11-29

Fixes found by building ten real charts (bars, lines, grouped columns, election donut, scatter, choropleth, locator map, table, arrow plot) against the live API.

- **Tool results mirror their text into `structuredContent.message`.** Clients that pass only `structuredContent` to the model (Claude Code) lost warnings, diffs, next steps and the `include` sections of `get_chart`.
- `style.number_format` no longer fails validation on line charts (`value-labels-format` defaults to `null`; options with a `null` default now accept any type).
- Column-chart annotations are positioned by category index, as Datawrapper expects (labels such as `x: "BSW"` were stored but not drawn); reference-line labels start at the plot's left edge; x ranges cover whole category bands.
- `update_chart` with `style` keeps the chart's current fields of object options (e.g. setting `number_format` turned value labels off).
- `unset` together with a new value for the same path replaces it (before, `unset` deleted the new value).
- `style.highlight` works for tables (bold row with background) and dot/range/arrow plots (category colors); `style.series_colors` colors scatter plots by the color column (`color-by-column`).
- Dot/range/arrow plots: `y_range` sets `range-extent: "custom"` so the range applies; `value_labels: true` labels both ends of arrows/ranges.
- `find_basemap("Bundesländer")` finds Germany's states (region words such as *Bundesländer*, *Landkreise*, *Kantone* imply their country unless another one is named).
- `describe_chart_type` no longer lists leftover options from other chart types for rarely sampled types (e.g. line options for the election donut).
- Locator map icon `circle-sm` defaults to a smaller scale (its shape is the same as `circle`).

## 1.0.0 — 2026-11-29

First stable release.

### Breaking

- **`ALLOW_RAW_TOKENS` is now off by default.** Passing a Datawrapper token straight through as `Bearer` is token passthrough (forbidden by the MCP authorization spec) and not allowed for directory listings. Set `ALLOW_RAW_TOKENS=true` only for private deployments; use OAuth otherwise.
- **`list_marker_icons` was removed** (22 tools). The icon ids are listed in `describe_chart_type("locator-map")` and in the `markers[].icon` parameter description.

### Chart viewer (MCP App)

- Shows the chart image in every state; published charts open via a **Live ↗** link (hosts such as Claude block third-party iframes, so the live embed rendered blank).
- Stays within ~450 px inline, warnings and embed code are collapsible, fullscreen when the host offers it.
- Transparent background, host theme tokens, WCAG-AA accent color, 44 px touch targets, safe-area insets.
- Shows “Preparing …” while the assistant is still writing the tool call; older viewers of the same chart become inactive.

### Tools

- `publish_chart` returns a preview image (cached when the chart is unchanged).
- Tool descriptions are factual (no behavioural instructions) and every tool has `annotations.title`.
- Raw `visualize`/`metadata` parameters link to Datawrapper's property documentation.
- Fixes: stacked/grouped column colors apply (`color-by-column`), range and arrow plots sort in the requested direction, stepped color scales use Datawrapper's `discrete` mode (`breaks: "rounded"` for round legend steps), tables keep fixed decimals, scatter plots get label/color columns automatically.

### Self-hosted HTTP server

- `TRUST_PROXY_HOPS` controls how the client IP is derived; spoofed `X-Forwarded-For` headers no longer bypass rate limits.
- Requests from Anthropic's egress ranges (claude.ai) share a larger rate-limit tier instead of throttling each other.

### Docs

- New README with install buttons, gallery of real charts, tool and skill overview, FAQ.
- `scripts/gen-readme-tools.ts` keeps the README tool list in sync (checked in CI); `scripts/gen-readme-gallery.ts` re-renders the gallery.

## 0.1.1 — 2026-11-29

- Registry namespace `io.github.JohnnyTheTank/datawrapper-mcp-v2` (case-sensitive).

## 0.1.0 — 2026-11-29

- Initial release.
