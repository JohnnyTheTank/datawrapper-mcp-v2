# Plan limits

Features this project cannot test with its free Datawrapper account. The server either refuses
them, passes them through untested, or only explains them. **How to test** says what an account
with the plan would have to run; set **Status** to `tested` afterwards and record the result.
Format: [README](README.md#entry-format).

### PLAN-001 Dual-axis charts

- **Area:** lines · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Needs:** Datawrapper Business or Enterprise plan. **Recheck 2026-12-19:** Still 400 for `dual-axis`. `GET /v3/charts/5rLAw` now answers 404 (other users' charts, see API-007); its keys are still in the CDN embed page.
- **On a free account:** `POST /v3/charts` with `type: "dual-axis"` answers 400 "Invalid visualization type"; `GET /v3/visualizations` does not list the type. Dual-axis charts of others are readable (`GET /v3/charts/{id}`, River chart `5rLAw` on 2026-12-02): their own keys are the ones of `defaultMetadata` in `src/catalog/defaults.snapshot.json` (`axisTitleY2`, `custom-range-y2`, `y2-grid`, `otherMarkType`, `otherMarkAxis`, `proportionalYDomains`, `dualYTicksAligned`, …).
- **How to test:** Create a `dual-axis` chart with two value columns of different units, set the keys above, read back `metadata.visualize`, export PNG.
- **Server handling:** Refused before any request with alternatives (two charts, small multiples, indexed lines) (`src/charts/service.ts`). Supporting it is on the roadmap.
- **Reported:** n/a
- **Sources:** CHANGELOG 1.2.0, 1.3.0 · `research/blog/findings.md` (F-013) · DOC-001

### PLAN-002 Waterfall charts

- **Area:** columns · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Needs:** Datawrapper Business or Enterprise plan. **Recheck 2026-12-19:** Still 400 for `waterfall`. `GET /v3/charts/OnrTk` now answers 404; the keys are in its CDN embed page.
- **On a free account:** `type: "waterfall"` answers 400 "Invalid visualization type"; not in `/v3/visualizations`, so the harvest has no `defaultMetadata` for it. A River `column-chart` (`OnrTk`, 2026-12-02, apparently switched from a waterfall) still carries its keys: `startValueColumn` (`{type: "total", enabled}`), `endValueColumn`, `subtotals`, `dataFormat` (`"differences"`), `colorPositive`, `colorNegative`, `colorTotal`, `connectingLines` (`"regular"`), `valueLabelsDifferences`, `tooltipsDifferences`, `tooltipsTotals`, `zoomToDifferences`, `waterfall-color-category`.
- **How to test:** Create a `waterfall` chart with start, changes and total; set the keys above, read back the metadata, export PNG.
- **Server handling:** Refused with alternatives (a bar or column chart of the changes, or stacked columns with an invisible base series) (`src/charts/service.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.2.0, 1.3.0 · `research/blog/findings.md` (F-013) · DOC-001

### PLAN-003 SVG and PDF export

- **Area:** export · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Needs:** A paid Datawrapper plan. **Recheck 2026-12-19:** Still 401 for sync SVG/PDF and async SVG; pricing lists PDF/SVG export for Pro and up.
- **On a free account:** Sync and async SVG/PDF exports answer 401/403 (BUG-011; 401 for both sync exports on 2026-12-02). Charts of paid accounts store the editor's export settings in `metadata.publish["export-pdf"]` (`unit`, `scale`, `width`, `height`, `colorMode`, `fullVectorMode`, `ligatures`, `transparent`, `dark`, `border`, `include`) and `["export-svg"]` (`width`, `height`, `fullVectorMode`, `transparent`, `dark`, `border`, `include`) — River scan 2026-12-02, about 15 of 330 charts.
- **How to test:** Export one chart, one choropleth and one locator map as SVG and PDF with `mode: "cmyk"`, `unit: "mm"`, `width: 180`, `full_vector: true`, `ligatures`, `transparent`, `dark`; check the files open in a vector editor; check that the async export (`/export/{format}/async`, polling `425 Too Early`) returns the file. Also covers BUG-015 (`<sup>`/`<sub>`).
- **Server handling:** `export_chart` passes all options and uses the async export for PDF/SVG (`src/tools/publish.ts`, `src/dw/client.ts`); untested beyond the refusal (`test/integration/publish-export.test.ts` uses the fake API).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.1.0, 1.2.0 · `skills/accessibility-and-publishing/SKILL.md`

### PLAN-004 ZIP export (self-hosting package)

- **Area:** export · **Status:** unconfirmed · **Evidence:** live, docs · **Last verified:** 2026-12-19 (live recheck)
- **Needs:** A published chart and a token with the scopes `chart:read`, `chart:write`, `visualization:read` and `theme:read`. Whether a plan is needed too: not checked. **Recheck 2026-12-19:** `GET /export/zip` of a published chart still answers 403.
- **On a free account:** With the project's token (without the two extra scopes) Datawrapper answers 403. A token with the scopes was not created.
- **How to test:** Create a token with the four scopes, export a published chart as `zip`, unpack it and open `index.html` from a local web server.
- **Server handling:** `export_chart(format: "zip")` explains the 403 with the needed scopes (`src/tools/publish.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.3.0

### PLAN-005 Custom static image formats (Image Publishing)

- **Area:** publish · **Status:** unconfirmed · **Evidence:** live, docs · **Last verified:** 2026-12-19 (live recheck)
- **Needs:** Image Publishing with custom formats (Pro plans, per the comment in `src/charts/embed.ts`). **Recheck 2026-12-19:** Even the default files did not appear: no `full.png`, `plain.png` or `plain_s.png` for a published test chart within 10 minutes (API-012).
- **On a free account:** Every publish creates `full.png`, `plain.png` and `plain_s.png` (seen live). Custom formats could not be configured.
- **How to test:** Configure a custom image format in the workspace, publish a chart, list which files appear under `https://datawrapper.dwcdn.net/<id>/` and whether the API names them anywhere (see API-012).
- **Server handling:** `get_embed_code` lists each default file a HEAD request finds, and none when none exists (`src/tools/publish.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.3.0

### PLAN-006 Custom themes, fonts and logos

- **Area:** themes · **Status:** unconfirmed · **Evidence:** inferred, live · **Last verified:** 2026-12-19 (live recheck)
- **Needs:** A workspace with its own theme (paid plans, assumed). **Recheck 2026-12-19:** `/v3/themes` still returns the five built-in themes; `/me` has no teams.
- **On a free account:** `GET /v3/themes` lists five built-in themes (`datawrapper`, `datawrapper-2012`, `datawrapper-extended-charset`, `datawrapper-high-contrast`, `pageflow`) and the account has no team (2026-12-02); `logo_id` in exports and embed codes and team default themes cannot be exercised.
- **How to test:** In a workspace with a custom theme and logo: `whoami` (team defaults), `list_themes`, create a chart without `theme` (the team default must apply), `export_chart` and `get_embed_code` with `logo_id`, `copy_chart` into the personal folders (BUG-010).
- **Server handling:** Theme and language default to team/workspace settings; `logo_id` is passed through (`src/tools/publish.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.2.0, 1.3.0

### PLAN-007 Team rules that restrict chart types, basemaps or themes

- **Area:** account · **Status:** unconfirmed · **Evidence:** inferred · **Last verified:** never
- **Needs:** A team with settings that disable chart types, basemaps or themes (plan not checked).
- **On a free account:** Not available to this project.
- **How to test:** Disable a chart type in the team settings, then `create_chart` with it in that team; record the status code and message.
- **Server handling:** The 403 hint mentions such rules as one possible cause (`hintFor` in `src/dw/client.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.3.0

### PLAN-008 Publish webhooks

- **Area:** publish · **Status:** unconfirmed · **Evidence:** docs · **Last verified:** never
- **Needs:** Webhooks configured in the workspace settings (plan not checked).
- **On a free account:** No webhook is configured, so `callWebhooks: false` cannot be told apart from the default.
- **How to test:** Configure a webhook to a request bin, publish once with `notify_webhooks: false` and once without; compare the calls.
- **Server handling:** `publish_chart` passes `notify_webhooks` as `callWebhooks` (`src/tools/publish.ts`). See API-001.
- **Reported:** n/a
- **Sources:** CHANGELOG 1.2.0

### PLAN-009 Workspace basemap library (private custom basemaps)

- **Area:** maps · **Status:** unconfirmed · **Evidence:** inferred, live · **Last verified:** 2026-12-02 (live batch)
- **Needs:** A workspace that has uploaded its own basemaps (plan not checked).
- **On a free account:** `GET /v3/basemaps` returns 4,787 basemaps with id, label, slug, keys, projection, tags, order and group — no field that marks a basemap as the workspace's own (2026-12-02). Custom geometry goes inline as `map.topojson`.
- **How to test:** Upload a basemap to the workspace library, then `find_basemap` and `match_regions` with its name and a choropleth on it; check that another user of the shared HTTP server does not see it.
- **Server handling:** Basemap lists are cached per user (`src/maps/basemaps.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 2.6.0

### PLAN-010 Footer download buttons and removing the attribution

- **Area:** publish · **Status:** unconfirmed · **Evidence:** blog, live · **Last verified:** 2026-12-19 (live recheck)
- **Needs:** Paid plans, according to the blog articles on plans and footer options. **Recheck 2026-12-19:** 2026 River charts carry `disableDatawrapperAttribution` and `freezeAttribution`, older ones `requiresAttribution`; pricing lists removing the attribution for Pro and up.
- **On a free account:** Not checked which footer keys the API accepts and which render. In 330 River charts (2026-12-02) the footer buttons are `metadata.publish.blocks` (`download-pdf` and `download-svg` true in 2 charts each). The attribution is not a chart setting: the published embed document carries `disableDatawrapperAttribution` (true in 65 charts, 12 of them with a built-in theme) and `freezeAttribution` (43), while `metadata.publish["force-attribution"]` is rare in charts published since 2025-06 (River scan, 2,830 charts) but common before: 166 of 275 charts published 2025-03 to 2025-05 and 184 of 274 published 2024-12 to 2025-02 (River scan, 3,330 charts), almost all `false`. Charts published until 2026-01-28 carry `requiresAttribution` instead (285 of 1,830 River charts, published 2025-11-05 to 2026-01-28: `true` 234, `false` 51); every chart published from 2026-01-29 on carries the two newer flags. A published chart keeps the embed document of its last publish.
- **How to test:** Set the footer options for PDF/SVG download and attribution through `metadata.publish`, publish, and look at the published footer.
- **Server handling:** None; `metadata` can pass them through raw.
- **Reported:** n/a
- **Sources:** `research/blog/findings.md` ("Not taken up": `pro-and-business-plans`, `footer-options-let-readers-download-and-embed-your-datavis`)

### PLAN-011 More API quota than the free tier, and the quota-exceeded answer

- **Area:** account · **Status:** unconfirmed · **Evidence:** docs · **Last verified:** 2026-12-19 (docs recheck)
- **Needs:** A paid plan for a higher quota; using up the free quota (500 creates, 1,000 publishes, 3,000 exports per workspace and month) to see the answer. **Recheck 2026-12-19:** The developer docs now say use beyond the free limits continues with credit-based billing; pricing lists overage per operation (create $0.04, publish $0.02, export $0.01). Exceeding may bill rather than block; not provoked.
- **On a free account:** The quota-exceeded answer was never provoked (it would block the account for the rest of the month).
- **How to test:** On a throw-away workspace, use up the export quota with previews and record status code, body and headers (reset date?).
- **Server handling:** A `402` is explained as quota used up (`hintFor` in `src/dw/client.ts`). See API-011 (no quota endpoint).
- **Reported:** n/a
- **Sources:** CHANGELOG 2.3.0
