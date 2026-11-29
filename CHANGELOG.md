# Changelog — Datawrapper MCP V2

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
