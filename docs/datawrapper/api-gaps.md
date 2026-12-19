# API gaps

Things the Datawrapper API (v3) cannot read or change although it should — mostly features the
editor has. Format: [README](README.md#entry-format).

### API-001 Webhooks cannot be configured through the API

- **Area:** publish · **Status:** open · **Evidence:** docs · **Last verified:** 2026-12-19 (docs recheck)
- **Wanted:** Endpoints to list, create and delete the workspace's webhooks ("chart published", …). **Recheck 2026-12-19:** Webhooks are still set in the app (Integrations); the API reference has none.
- **Today:** Webhooks exist only in the workspace settings of the app. `POST /v3/charts/{id}/publish` can only skip them (`callWebhooks: false`).
- **Server handling:** `publish_chart(notify_webhooks)`; the skill documents chart interaction events instead (`skills/accessibility-and-publishing/SKILL.md`).
- **Reported:** no
- **Sources:** CHANGELOG 1.2.0 · PLAN-008

### API-002 Region insets of locator maps are editor-only

- **Area:** locator-map · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Wanted:** Setting the region inset (city or state outline) of locator maps through `metadata.visualize`. **Recheck 2026-12-19:** `miniMap {enabled: true, opt: "region", bounds}` rendered no inset (a guessed shape; the editor's keys are unknown); `opt: "globe"` renders the globe inset.
- **Today:** The editor builds the region inset when publishing from the editor; through the API only the globe inset works (`miniMap: {enabled, opt: "globe", …}`). Choropleth and symbol maps take `type: "region"` through the API.
- **Server handling:** `map.mini_map` offers the globe; the option docs and the locator skill say the region inset is editor-only (`src/catalog/knowledge.ts`, `skills/locator-maps/SKILL.md`).
- **Reported:** no
- **Sources:** CHANGELOG 1.4.0, 2.5.3

### API-003 Symbol maps cannot be geocoded through the API

- **Area:** maps · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Wanted:** Symbol maps from place names, addresses or region codes, as the editor's upload step offers. **Recheck 2026-12-19:** Place names without lat/lon draw no symbols; `/v3/geocode` answers 404.
- **Today:** The editor geocodes names before it stores the chart. Through the API, rows without latitude/longitude draw no symbols.
- **Server handling:** `create_chart` refuses symbol maps without lat/lon columns before any request (`src/charts/service.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.3.0 · `research/blog/findings.md` ("Not taken up": `better-data-upload-symbol-maps`)

### API-004 Chart search has no type filter

- **Area:** api · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Wanted:** `GET /v3/charts?type=d3-bars`. **Recheck 2026-12-19:** `type` is still rejected (400); `limit` now goes up to 500.
- **Today:** `GET /v3/charts` filters by search text, folder, team, workspace, user, published and deleted state, not by chart type.
- **Server handling:** `search_charts(type)` scans up to 2 pages of 500 charts (the largest `limit`, 501 answers 400) and filters locally, `next_offset` resumes (`src/tools/discovery.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.2.0 · `test/integration/api-v12.test.ts`

### API-005 Administrative boundaries for locator maps are not available

- **Area:** locator-map · **Status:** open · **Evidence:** workaround, live · **Last verified:** 2026-12-19 (live recheck)
- **Wanted:** An endpoint that returns the outline of an administrative region by name or id, as the editor's boundary search does. **Recheck 2026-12-19:** `/v3/boundaries` answers 404; no boundary endpoint is documented.
- **Today:** The editor finds boundaries in its own vector tiles; there is no API for them.
- **Server handling:** `boundary` markers look the shape up in OpenStreetMap (Nominatim, the same OSM relations), one request per 1.1 s for the whole server, at most 30 per call, cached (`src/maps/boundaries.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.4.0, 2.5.2

### API-006 No endpoint for the locator-map icon library

- **Area:** locator-map · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Wanted:** A list of the editor's icons with id and SVG path, or markers that may name an icon by id alone. **Recheck 2026-12-19:** Still no icon endpoint (`/v3/icons` etc. 404); an id alone draws no icon (BUG-002).
- **Today:** Markers must carry the SVG path of the icon; an id alone breaks the export (BUG-002).
- **Server handling:** 31 icons with paths shipped in `src/maps/icons.json`; listed in `describe_chart_type("locator-map")`.
- **Reported:** no
- **Sources:** `research/blog/findings.md` (F-014) · CHANGELOG 1.0.0

### API-007 Locator markers of other users' maps: API 403, CDN readable

- **Area:** locator-map · **Status:** cannot reproduce · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Wanted:** Read access to the marker JSON of published maps (as the published chart uses it), to learn keys such as vignettes or icon backgrounds from real maps. **Recheck 2026-12-19:** Changed: `GET /v3/charts/{id}` of other users' maps now answers 404 too, `/data` 403. Their markers are public only under the version path (`dwcdn.net/fsa85/5/dataset.json`), not at `/fsa85/dataset.json`.
- **Today:** `GET /v3/charts/{id}/data` answers 403 for maps of other users, but the published marker JSON is public at `<publicUrl>dataset.json` (2026-12-02: three River maps and five blog maps, all readable; `dataset.csv` is 404 for locator maps). `GET /v3/charts/{id}` returns their metadata. The earlier note "charts of others are not readable" did not hold.
- **Server handling:** `npm run river-scan` reads the published markers and reports fields the marker builder does not write (`scripts/river-scan.ts`, `scripts/lib/river-signals.ts`). Where `GET /v3/charts/{id}` answers 404, the River scripts take the chart from the published embed page (`chartFromEmbed` in `scripts/lib/dw-read.ts`).
- **Reported:** n/a
- **Sources:** `research/blog/findings.md` (F-016) · `research/river/README.md`

### API-008 No validation of `metadata.visualize`

- **Area:** api · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Wanted:** A 400 for unknown keys or invalid values, or a validation endpoint (dry run) that checks a payload against the chart type. **Recheck 2026-12-19:** Unknown keys, a string `"true"` and a whole `metadata.language` section are still stored without error.
- **Today:** Every value is stored; mistakes show only as a chart that ignores them (BUG-016) or an export that fails (BUG-001, BUG-003). This holds for whole metadata sections too: four River charts (2026-12-02) carry a `metadata.language` section, apparently written by an API client; one says `en-GB` while the chart's `language` is `nb-NO`. Another, published 2026-12-02, has a `metadata.intro` string next to `describe.intro`. Wrong value types are stored as well, e.g. `force-grid: "true"` (a string) on a split-bar chart.
- **Server handling:** Local schema validation with "did you mean" suggestions (`src/tools/schema.ts`), option checks against the harvested defaults (`src/catalog/options.ts`), local checks before any quota is spent (`src/charts/checks.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.3.0, 2.6.0

### API-009 Google Sheets data refreshes only in the editor

- **Area:** data · **Status:** open · **Evidence:** docs · **Last verified:** 2026-12-19 (docs recheck)
- **Wanted:** Refreshing a chart linked to a Google Sheet through the API (as `POST /v3/charts/{id}/data/refresh` does for external URLs). **Recheck 2026-12-19:** Still no Google Sheets endpoint; `/charts/{id}/data/refresh` exists without documented behaviour.
- **Today:** Datawrapper re-reads the sheet when the chart is opened in the editor; published charts change on republish only. Live updates need the sheet's CSV URL as external data.
- **Server handling:** `data.google_sheet` says so in its description; Google Sheets links are rewritten to their CSV export for `external_url` (`src/data/normalize.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.3.0

### API-010 Tooltips and other interactive states cannot be rendered

- **Area:** export · **Status:** open · **Evidence:** inferred, docs · **Last verified:** 2026-12-19 (docs recheck)
- **Wanted:** An export of a tooltip for a given row (or a check endpoint that evaluates tooltip templates and reports unknown variables). **Recheck 2026-12-19:** Still no endpoint that renders tooltips or checks templates.
- **Today:** Exports show the static chart only. A tooltip template with a wrong variable or a syntax error goes unnoticed until a reader hovers.
- **Server handling:** Templates and formulas are checked and rewritten locally (`src/charts/variables.ts`, `src/charts/checks.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 2.5.0, 2.7.0

### API-011 No way to read the remaining quota or the account's plan features

- **Area:** account · **Status:** open · **Evidence:** live, docs · **Last verified:** 2026-12-19 (live recheck)
- **Wanted:** The used and remaining monthly quota (creates, publishes, exports) and the plan's features (chart types, export formats) in `GET /v3/me` or a separate endpoint. **Recheck 2026-12-19:** `/v3/me` and `/v3/workspaces/{slug}` still carry no plan or quota; pricing now names overage prices but no way to read usage.
- **Today:** `GET /v3/me` returns id, email, name, role, language, presenceColor, avatar, customAvatar, teams, workspaces, chartCount, url and primaryTeam; `GET /v3/workspaces/{slug}` id, slug, name, avatar, color and settings (only `configuration.preferences`). No plan, quota or feature field (2026-12-02). Plan-only chart types are simply missing from `/v3/visualizations`; SVG/PDF fail with 401/403 (BUG-011); the quota shows only when it is used up. The web interface does not show the usage either (maintainer's check of the app, 2026-12-02), so neither a person nor a client can tell how close a workspace is to the limit.
- **Server handling:** Quota numbers are hard-coded (`quotaNote` in `src/tools/util.ts`); plan-only types are a fixed list (`src/charts/service.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.2.0, 2.3.0

### API-012 Static images of a publish are not listed

- **Area:** publish · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Wanted:** The chart (or the publish answer) lists the image files the publish created. **Recheck 2026-12-19:** Changed: for a published test chart none of `full.png`, `plain.png`, `plain_s.png` existed within 10 minutes; River charts have `full.png` and `plain.png` but `plain_s.png` is 404 for all 5 checked. The web-component `<noscript>` points at `full.png`. `GET /charts/{id}/display-urls` lists only the standalone URL.
- **Today:** Every publish creates `full.png`, `plain.png` and `plain_s.png` on the CDN, but the API does not name them; whether they exist (or which custom formats exist, PLAN-005) is only found by requesting them.
- **Server handling:** `get_embed_code` sends a HEAD request per file and names only the files that exist (`publicFileExists` in `src/dw/client.ts`, `src/tools/publish.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.3.0, 2.3.0

### API-013 Keys for several locator-map features are unknown

- **Area:** locator-map · **Status:** unconfirmed · **Evidence:** blog, live · **Last verified:** 2026-12-02 (River scan)
- **Wanted:** Documented keys for vignettes, areas below map features, marker toggles, KML import, the PDF border and the embed's `vis.patch()`.
- **Today:** The blog shows these features; no key was found in `defaultMetadata`. The published markers of five blog maps (2026-12-02, incl. the articles on vignettes, highlighted regions and import) carry no vignette or toggle key. They do carry fields the API docs do not name: `data` on areas, lines, points and arrows (the editor's boundary search result with OSM id, admin level and bbox, the properties of an imported file, arrow `tipLabel`/`tailLabel`), `icon` on lines and areas, `visible` with `visibility.desktop`/`mobile`, `markerTextColor`, `wikidata`, `icon.text.enabled` (numbered icons render without it). The River scan (3,830 charts, 2026-12-02) adds: `size` on lines and areas, `icon.scale`, `markerSymbol`, `stroke` (`color`, `enabled`, `opacity`, `weight`) on points next to `iconStroke`, `icon.textBaseline`, `icon.vCenter`, `icon.outline`, `icon.oldEmptyIconDimensions`, `locked` on areas, lines and arrows, `visible` on groups, `text.buffer` on points, `tooltip` on arrows, `anchor`/`class`/`connectorLine` on arrows, `groupId` on groups (nested groups), imported features as whole FeatureCollections (`feature.features`, `feature.crs`), `fill: true` on points (6 maps published 2025-11 to 2026-02), `fill`/`stroke: true` on lines next to `properties.stroke*` (2 maps published 2025-09/10), and `textPosition: null` on points (2 maps published 2024-10). What they do was not checked. Their maps use `visualize` keys the catalog lacks: `highlight` (a region with OSM id and bbox), `addRegion`, `importMarkers`.
- **Server handling:** None until the keys are understood; `npm run river-scan` reports such fields in new River maps (`scripts/lib/river-signals.ts`).
- **Reported:** no
- **Sources:** `research/blog/findings.md` (F-016) · API-007

### API-014 Data upload takes text only

- **Area:** data · **Status:** open · **Evidence:** live, blog · **Last verified:** 2026-12-19 (live recheck)
- **Wanted:** Uploading Excel or ODS files with sheet selection, as the editor's upload step does. **Recheck 2026-12-19:** An xlsx PUT to `/data` answers 415.
- **Today:** `PUT /v3/charts/{id}/data` takes CSV text (and JSON for locator maps). An .xlsx body (`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`) answers 415 Unsupported Media Type and leaves the data unchanged (2026-12-02).
- **Server handling:** Data goes in as CSV, rows or columns (`src/data/normalize.ts`).
- **Reported:** no
- **Sources:** `research/blog/findings.md` ("Not taken up": `new-upload-step`)
