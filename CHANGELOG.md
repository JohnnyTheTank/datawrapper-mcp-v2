# Changelog — Datawrapper MCP V2

## 2.13.2 — 2027-01-02

### Dependencies

- `@modelcontextprotocol/server` and `client` 2.6.0, now limited to `~2.6.0`: the SDK may change or remove its experimental skills wiring in a minor release, and npm installs resolve the newest version the range allows.
- Skills are passed to the server as an extension (`extensions`) instead of the deprecated `attach()`. Clients see no difference.
- `hono` 5.0.5 (security fixes); dev tools (TypeScript 7.1, Biome 2.6.12, Vite) and the Node build image updated.

## 2.13.1 — 2026-12-20

### Dependencies

- `@modelcontextprotocol/ext-apps` 2.2.0 (chart viewer), `@hono/node-server` 2.1.13, `papaparse` 5.7.2; dev tools (Biome 2.6.11, tsx, Vite, type packages) and the CodeQL action updated.
- Tests: the Nominatim rate gate is tested with fake timers instead of real waits.

## 2.13.0 — 2026-12-19

### Charts

From Datawrapper's changelog of October to December 2026:

- Election donuts: `style.majority_line` draws the line at the absolute majority (half of all seats + 1, computed by Datawrapper), optionally with a label (`{label: "Majority"}`) and without the number (`{value: false}`). `style.semicircle` gives the flat half circle. `style.value_labels: false` now hides the seat numbers and `style.slice_labels: "none"` all slice labels (before: ignored).
- Pies and donuts: `style.group_slices.color` colors the "Other" slice, and `style.series_colors: {"Other": "#ccc"}` does the same when no row is called "Other". Datawrapper keeps that color in `group.color`, not in the color map.
- Small multiple lines: `style.independent_scales: {extend_to_zero: true}` starts every panel at zero. Updates keep the stored object's other fields.
- Range highlights and reference lines: `mobile: "hide"` shows them on desktop only, `"only"` on mobile only, like text annotations. Their labels follow.
- Catalog defaults refreshed from the API: election donut `donut-shape` (was `shape`) and `majorityLine`, `group.color` for pies, `independentYScales` object for multiple columns.

From the recheck of all Datawrapper notes (2026-12-19):

- Locator maps: `icon_background` also takes a color (`"#c71e1d"`); Datawrapper renders colored discs again (BUG-001).
- `get_embed_code` names only the static images that exist; a publish does not always create all three (API-012).
- `search_charts` with `type` scans up to 1,000 charts in two calls (pages of 500) instead of 500 in five.
- River scripts read other users' charts from their published embed page, since `GET /v3/charts/{id}` answers 404 for them (API-007).

## 2.12.0 — 2026-12-15

### Charts

- Small multiple line charts with several lines per panel (new in Datawrapper since 2026-12-14): `multiple-lines` takes grouped data (`Date,Panel,A,B`), detected automatically. `style.area_fills` and `style.band` work there, `panels.titles` and `panels.hide` take the values of the panel column, and two new fields set the line to sort by (`panels.sort_series`) and units per panel (`panels.formats`). `analyze_data` suggests the type for such data.
- `style.band` with `line_symbols` no longer draws symbols on the hidden bounds of the band.
- `style.area_fills` and `style.band` on an update replace a fill between the same two lines instead of drawing it twice. `panels.reverse` says which order it gives.
- Catalog defaults refreshed from the API: `multiple-lines` `datasetType: "auto"`, election donut `shape`.

### Requirements

- Node.js 22.12 or newer (before: 22.0), because the HTTP server now uses Hono 5.

## 2.11.2 — 2026-12-07

### Chart viewer (MCP App)

- Taller inline card: up to 900 px instead of 500 px, or the host's `containerDimensions.maxHeight` when that is smaller. Charts now fill the card width inline where 500 px cut them short; tall charts (tables, long bar lists, portrait maps) gain most.
- Hidden host diagnostics: three clicks or taps on the chart id show the container size, display mode and platform the host reports and whether the host clips the card, and let you try other card heights (500 px, 900 px).

## 2.11.1 — 2026-12-07

### Chart viewer (MCP App)

- The viewer's `ui://` URI carries a hash of its HTML (`ui://datawrapper/chart-viewer-<hash>.html`), so a client that caches the viewer by URI loads the new one after an update. After 2.11.0, Claude still showed the old toolbar for the hosted server.

## 2.11.0 — 2026-12-07

### Chart viewer (MCP App)

- The toolbar fits on one line again: desktop/mobile, light/dark, refresh, open live chart and edit are icon buttons with tooltips and accessible names.
- Published charts get a copy-link button next to the live link. It copies the chart URL and shows a check for a moment.

## 2.10.0 — 2026-12-07

### Chart viewer (MCP App)

- "PDF ↓" next to "PNG ↓" exports the chart as PDF with the width, theme and chart-only setting shown and hands it to the host's download. PDF export needs a paid Datawrapper plan; on other plans the viewer shows the server's hint.
- Published charts show their URL with a Copy button in the "URL & embed code" section, also when the viewer was opened with `preview_chart` (the embed code still comes only with a publish result).

## 2.9.1 — 2026-12-03

### Option catalog from the Datawrapper API

- The option catalog takes its defaults from `GET /v3/visualizations/{id}`. Before, they came from the embed page of a published chart, which keeps the defaults of that chart's last publish. `describe_chart_type` and the skill references show the current defaults. Election donuts list the `legend` style fields and the defaults of `color_key`, `label_text_slices` and `label_values_slices`.
- `independentYScales` (small multiples of lines and columns) accepts Datawrapper's current object form `{enabled, rounded, extendToZero}` as a raw `visualize` key. 2.9.0 rejected it with "must be boolean". The plain boolean still works; `style.independent_scales` keeps writing it.

## 2.9.0 — 2026-12-01

### Claude Desktop extension

- Every release attaches `datawrapper-mcp.mcpb`, a Claude Desktop extension (MCP Bundle) of the local server. Opening it installs the server without Node.js or a config file. Claude Desktop asks for the API token and stores it in the system keychain. The house style, export folder, previews, confirmation mode and request timeout are fields in its settings dialog.
- `DW_EXPORT_DIR` resolves a leading `~` to the home folder. Hosts that start the server without a shell passed `~/…` through unchanged. The extension saves exports to `~/Downloads/Datawrapper` by default instead of `./exports` in whatever folder Claude Desktop starts the server in.

## 2.8.0 — 2026-12-01

### HTTP server and tests

- The HTTP server starts with `HOST=::1` (IPv6 loopback) without `PUBLIC_URL`. Before, it built the invalid URL `http://::1:3000` and exited on start. `HOST=::` now gets the public URL `http://localhost:<port>`, like `0.0.0.0`.
- CI runs the tests with coverage and fails below 85% of statements or 80% of branches. New tests cover the HTTP start settings, publishing, unpublishing, exports, the read-only discovery tools, resources, prompts and completion.

### Usage statistics per MCP client

- The server counts requests and tool calls (per tool) also per MCP client; `GET /stats` returns them as `byClient`. Countries and monthly users are not split by client.
- The usage dashboard (`npm run stats`) has a client filter. Its client list shows tool calls, user-days and requests per client. Days counted before this version have per-client user numbers only.
- The dashboard and `collect-stats.ts show` no longer show restarts.

## 2.7.0 — 2026-12-01

### Tooltip variables follow Datawrapper's rule

- Tooltip templates and computed-column formulas address columns by variables. The server described them as "lower-cased, non-alphanumerics → '_'", but Datawrapper removes those characters instead: "Einwohner je km²" is `einwohner_je_km`, not `einwohner_je_km_`. The rule is now the one in Datawrapper's chart code, including `_1` suffixes for columns whose variables collide.
- `create_chart` and `update_chart` rewrite variables that clearly mean one column before upload (old `_` rule, upper case, umlauts) and say so under Notes. A quoted column name where a value goes (`{{ "Einwohner je km²" }}`, `FORMAT("Einwohner je km²", "0.0")`) becomes the variable. Other unknown names are warnings with a suggestion. Before, a wrong variable went unnoticed: tooltips are not part of the PNG preview.
- `create_chart`, `update_chart` and `analyze_data` return the variable of every column (`column_variables`, `columns[].variable`).

### One chart viewer per "show me a chart"

- `get_chart` no longer opens the chart viewer; it is the text view of a chart (details, metadata, data, embed codes). Asked to show a chart, agents called `get_chart` and `preview_chart` together, and MCP Apps clients opened two viewers: one with the preview and one with only "Press Refresh". The viewer that loaded last made the other inert, which could be the one with the image.
- The server instructions name `preview_chart` as the tool to show a chart. New eval task `show-chart`: before the change no run of Haiku or Sonnet (with and without tool search, 12 runs) showed the chart with `preview_chart` alone. After it, every run starts with `preview_chart`. The `get_chart` calls that remain come after the preview and only because the eval's fake API answers with a 1×1 PNG.

### Security

Patches from a Claude Security scan of 2.6.0, each checked by a second reviewer. None is known to have been used.

- **Linear time for untrusted input:** footnote and Markdown checks, tooltip placeholders, text cleanup, Google Sheets links, custom topologies, `map.patterns`, `visualize` keys, `find_basemap` query expansion and "did you mean" suggestions no longer slow down quadratically on long crafted input.
- **HTTP server:** `/mcp` reads request bodies up to 4 MiB (before 12 MB) and parses them once. Larger inline data goes through `external_url`, `data.google_sheet` or the local server. The basemap value cache holds at most 32 MiB.
- **Client metadata documents:** their hosts are resolved by a separate resolver with one short try, so slow nameservers cannot hold up the server's other DNS lookups; private DNS answers no longer appear on the consent error page.
- **Token refresh from claude.ai:** when the rate-limit bucket shared by Anthropic's egress addresses is empty, a code or refresh token this server issued is counted per Datawrapper user, so sign-in and refresh keep working.
- **Delete dialog:** `delete_chart` names the action, chart id and consequence first and then the chart title on one line, cleaned of control and bidi characters and cut to 80 characters. A chart title can no longer make the dialog read like a different request.

### Usage statistics

- `collect-stats prune --before YYYY-MM-DD` deletes earlier days from the collected file; later collections skip them. The dashboard filters by a date range.
- The dashboard shows error text as text and links only absolute run URLs.

## 2.6.0 — 2026-11-30

### Unknown fields are reported

- `create_chart` and `update_chart` reject fields they do not know, at any depth, before anything is sent to Datawrapper: `style: {sortt: true}` now answers `style: unknown field "sortt" … Did you mean "sort" or "sort_by"?`. Before, such a field was dropped without a word and the chart missed what was asked for. Free-form parts (series names in `series_colors`, `visualize`, `metadata`, data rows) accept any key as before.
- `describe_chart_type` lists the `style` fields a chart type supports, with their values. The list is derived from what the server does with each field for that type; the type references of the `building-charts` skill carry it too.

### Output schemas

- 16 tools declare what they return in `structuredContent` (`outputSchema`): the chart tools (`create_chart`, `update_chart`, `get_chart`, `preview_chart`, `copy_chart`, `search_charts`, `publish_chart`, `get_embed_code`), folders, comments, `analyze_data`, `find_basemap` and `match_regions`. Clients that process results in code know the fields.
- A result always fits its schema: a success without structured content carries its text as `message`, and content that does not fit is sent in that form and logged (field names only) instead of failing a call that already changed the chart.

### Smaller tool list

- `update_chart` names the fields of `style` (with their values), `map` and `annotations` and points to `create_chart` instead of repeating their schemas; `markers` keeps its schema. The tool list shrinks from about 167,000 to 133,000 characters, which every client without deferred tool loading sends with each conversation. Arguments are validated against the full schemas as before; the same call gives the same result and the same Datawrapper requests. `DW_TOOL_SCHEMA=full` brings the long form back.
- Agent evals back the change (Haiku and Sonnet, three runs per task). With tool search, the six tasks that change an existing chart passed as often as with the long form (Sonnet 17 of 18 runs, Haiku 14 of 18, in both forms), with the same number of tool calls and 36–40 % fewer input tokens. An earlier, shorter form that also left `markers` and the `style` values out passed with all schemas in context but needed extra calls for map and marker changes under tool search; that is why those two stayed in.
- `describe_chart_type` lists the fields inside object-valued `style` fields with their values (`color_scale.mode`: `"continuous" | "steps"`). With the field names alone, agents guessed values.
- Agent evals: `npx tsx scripts/eval/run.ts` lets `claude -p` solve the tasks in `evals/` against a fake Datawrapper API and scores the charts by machine (see docs/development.md).
- `npx tsx scripts/tool-budget.ts` prints the size of every tool definition; a test keeps the list below a ceiling.

### Chart viewer (MCP App)

- Larger preview: inline, the image uses the space header, toolbar and warnings leave of the 500 px card instead of a fixed 260 px; in fullscreen it fills the stage width, keeps its aspect ratio and stays within the host's container height.
- Sharper preview: `preview_chart` takes an optional `zoom` (1–2, default 1). The viewer asks for zoom 2 on Refresh, the width/theme/chart-only toggles and when it switches to fullscreen, and falls back to 1x if a 2x image exceeds the size limit. `create_chart` and `update_chart` keep returning 1x images, so the model's context does not grow.

### Security

Findings of a security audit of 2.5.3. None is known to have been used.

- **One-time sign-in links need confirmation:** `open_in_editor` returns the plain editor URL unless the user confirmed the link (client dialog or `user_confirmed: true`). While an issued link works, every tool refuses input that contains it, so text planted in a chart or comment cannot make the assistant write it into a chart, a comment or a URL.
- **Basemap caches are per user:** on a shared server the basemap list and region values one token fetched were served to every user for a day. Private basemaps of a workspace stay with the accounts that can read them; users with the same list still share one copy.
- **Moves and copies into another team ask first:** `move_charts`, `copy_chart`, `update_folder` and `copy_folder` need confirmation when charts or folders enter a team or workspace they are not in (its members can then see and edit them). Moves inside a team, into a folder or to the personal charts are unchanged.
- **No redirect for unknown clients before the user acted:** `/authorize` answers a request it cannot accept (wrong `response_type`, missing PKCE, wrong `resource`) with an error page unless the client is a built-in known one. Before, a self-registered client could turn a link to the server into a redirect to its own address.
- The redirect that carries the authorization code sends `Cache-Control: no-store` and `Referrer-Policy: no-referrer`.
- A failed client-metadata fetch shows a fixed text; the network error (address, port) goes to the log.
- `/mcp` runs without a checked bearer only in the local `MCP_AUTH=none` mode (no behaviour change; guards against a later routing mistake).

## 2.5.3 — 2026-11-30

### Documentation

- **Shorter README:** environment variables, remote-server details, `OAUTH_SECRET` rotation and usage statistics moved to [docs/configuration.md](docs/configuration.md); commands, architecture and releasing to [docs/development.md](docs/development.md); the security model to [SECURITY.md](SECURITY.md#security-model). The README's Gallery and Tools links now work (their headings had an invisible character in the anchor).
- The landing page's "Security details" link opens the security model in SECURITY.md; the OAuth metadata's `service_documentation` points to the self-hosting section.

### Tool schemas and descriptions

- Descriptions match what the server does: `number_format` abbreviates with `'0.0a'`; `negative_color` applies to column charts (bars use `color_by`); `sort_by` also covers grouped/stacked/split bars and small multiples; `region_column` defaults to the best-matching text or code column; locator markers include boundaries (max 30); `search_charts` accepts type aliases; `get_guide` reference paths are `references/types/…`.
- Option docs for lines (`symbols.on: 'both'`, `valueLabels.maxInnerLabels`, `lastValueOutside`), scatter reference lines (`@stroke`), map color scales (`quantiles-2` … `quantiles-11`), map labels (`inverted`), locator insets (globe only via the API) and locator zoom (0–16).
- Dual-axis alternatives now suggest two charts or small multiples first.
- `delete_folder` and `add_comment` are marked as needing confirmation in the README and on the landing page, as they already were in the server.

### Skills, hosting

- Skills: `export_chart` lists the ZIP format; locator-map limits include boundary markers; choosing-a-chart suggests alternatives for two units over time.
- The privacy policy names OpenStreetMap Nominatim (region names for `boundary` markers on locator maps).
- `server.json` and `.env.example` document `DW_EXPORT_DIR`, `DW_REQUEST_TIMEOUT_MS`, the optional token scopes and `DW_PREVIEW` correctly.

## 2.5.2 — 2026-11-30

### Security (hosted server)

- **Client address on Fly:** `TRUST_CLIENT_IP_HEADER` names a header the platform sets to the client's address on every request (`Fly-Client-IP`); the public instance uses it. With `TRUST_PROXY_HOPS=1` the server read the last `X-Forwarded-For` entry, which on Fly is the app's own address: all visitors shared one bucket of 30 OAuth requests per minute, the larger allowance for claude.ai never applied, and countries in the usage counts came from that address.
- **`/mcp` rate limit per user** instead of per token: a refreshed token no longer starts a new allowance.
- **OAuth:** error pages send the same headers as the consent page (CSP, `X-Frame-Options`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`); `/register` and `/token` answer 400 instead of 500 to JSON bodies that are no object or carry non-text parameters; loopback redirects may differ from the registered one in the port only (not in query or credentials); the metadata fetch also refuses IPv4-compatible and IPv4-translated IPv6 addresses and the ORCHID ranges.
- **OAuth:** `/authorize` refuses a `code_challenge` that is not the unpadded base64url of a SHA-256 hash (43 characters); such a challenge could never be met at `/token`.
- **Pages:** the Content-Security-Policy sets `base-uri 'none'` and no longer allows inline styles (the pages use none).
- **Host names:** a server with a public `PUBLIC_URL` no longer answers for `localhost`, `127.0.0.1` and `::1` (`Host` and `Origin`); a local server still does. Add a name to `ALLOWED_HOSTS` to reach a public server under it.
- **Statistics handover during a rotation of `OAUTH_SECRET`:** the new process also accepts the handover of a predecessor that ran with a secret from `OAUTH_SECRET_PREVIOUS` (before: 401, the counts since the last collection were lost). Without `STATS_SECRET` the two processes hash user ids with different keys, so users active before and after are counted twice that day.
- **Usage counts:** tool and client names such as `constructor` are counted as names.

### Local server and maps

- `export_chart` with `save_to` creates no folders through a symlink that leaves the export directory (before, only the file itself was refused), and refuses `save_to` over HTTP before the export, which no longer costs quota.
- Locator maps: at most 30 `boundary` markers per call (each is one OpenStreetMap lookup, and lookups run one per 1.1 s for the whole server). When lookups are queued for more than 90 s, a call says so instead of waiting.
- `export_chart` with `save_to` does not write through a symlink at the file name (`O_NOFOLLOW`).
- `source_url` takes web links only (`javascript:` and other schemes are refused before the API call).
- `get_guide` checks the file path with the platform's path separator.
- MCP App viewer: "Live" and "Edit" open https links only. Dev harness: `/__mcp/call` answers the harness page only.
- Build: the GeoIP download is unpacked with a size cap.

## 2.5.1 — 2026-11-30

### Security

- **Reserved key names stay data.** `update_chart` refuses `unset` paths that contain `__proto__`, and columns or lines named `__proto__` or `constructor` are handled as ordinary names. Before, such a path or a table column with that name wrote into an object every request of the server process shares; the hosted server then answered no MCP request until it restarted.
- **OAuth consent page:** a client counts as verified only when its `client_id` is one of the built-in entries.
- **`data.google_sheet` accepts Google Sheets links only** (`https://docs.google.com/spreadsheets/…`, checked on the parsed URL). Before, any URL that contained that text was passed to Datawrapper, which fetched it, without the confirmation that `external_url` asks for. A sheet source set through raw `metadata.data["google-spreadsheet-src"]` is confirmed like an external URL. `external_url` and `external_metadata_url` must be http(s).
- **Custom basemaps:** the size of `map.topojson` is checked before it is processed, and the rings of a topology may resolve to at most 1,000,000 points. Before, a small file whose rings repeated one arc could use up the server's memory.
- **HTTP server:** `/mcp` and `/stats/handover` check the bearer token before they read a request body. Before, a body sent without `Content-Length` was read into memory first (up to 12 MB and 64 MB).
- **Script embed code:** render-flag values (`search`, `logoId`) can no longer add attributes to the `<script>` tag (`$1`, `$'` in a value were expanded); `'` and `>` are escaped too.

## 2.5.0 — 2026-11-30

From the Datawrapper blog (see `research/blog/findings.md`); every option was rendered against the live API.

### Line charts and small multiples

- **Connect gaps:** `style.connect_gaps` and `series_styles[column].connect_gaps` draw a line across empty cells — for series with different intervals (yearly next to monthly values). Other lines keep their gaps.
- **Reference line in every panel:** `style.panels.repeat: [{column, color, dash, width, in_legend, own_panel}]` repeats a column (total, average) in each panel of `multiple-lines`; `panels.hide` removes panels, `panels.titles` sets panel titles (HTML).
- **Fixed:** `dash: "dashed"` drew dots and `"dotted"` long dashes in `series_styles`; they now draw what they say.

### Tables

- **Cell colors by category:** `style.table.cell_colors: {column: {by, text, background, hide_by}}` colors a column's cells by the categories of another column. `hide_by` hides the category column (a column removed with `hide_columns` cannot color cells).

### Locator maps

- Point markers take `rotate` (label rotation in degrees) and `icon_background` (white disc behind the icon).

### Checks and guidance

- New hints: pies and donuts with more than 5 slices (unless grouped), more than 7 different `series_colors`.
- Skills: a "Colors" section (categories, grey, sensitive topics, color keys), how to choose a map color scale (steps vs. continuous, breaks by message, diverging), rules for stacked charts, areas and line axes, recipes for recurring charts, chart series and translations. The server instructions mention the copy-and-update workflow.

### More from the blog (second batch)

- **Lines:** `series_styles[column]` takes `value_labels: {max, last_outside}`, `symbol_style: "hollow"` and `symbol_size`.
- **Scatter:** `size_legend` takes `layout` (stacked/nested), `values`, `format`, `label_position`; `custom_lines` areas take `stroke`.
- **Arrow maps:** `map.symbols.arrows: {angles, angle, color, negative_color}`.
- **Map place labels:** `type` (point, capital, region, country), `align`, `inverted`.
- **Color scales:** `color_scale.quantile_classes` (2–11) for continuous quantile scales.
- **Live data:** GitHub file pages (`…/blob/…`) in `external_url` are rewritten to the raw file.
- **Tooltips:** the local check accepts lambdas (`f(d) = …`) in array functions; the skill documents SORT/MAP/FILTER/SLICE.
- **New hints:** a "Total" column inside a stacked chart, titles over 100 characters, skewed values on an evenly spaced choropleth scale, more than 12 panels, area charts with fewer than 6 dates.

### Guidance (third batch)

- Skills: surveys and polls, small multiples, log scales, dual-axis alternatives, titles and where text goes, right-to-left locales, table design, what to map (specific basemaps, small samples, two-party maps, cartograms), locator-map tips, a second signal besides color, and two rendered scatter recipes (strip plot with jitter, lollipop).

### Color checks

- New hints: series, base or negative colors that are almost invisible on white (contrast below 1.25:1), pure fully saturated colors (`#ff0000`, `#00ff00` …), and table text with less than 3:1 contrast on its cell or row background (`table.cell_colors`, `table.rows`).

### Skills and evals

- `building-charts` is shorter: the recipes and the color rules moved to `references/recipes.md` and `references/colors.md` (read with `get_guide('building-charts', 'references/…')`); the skill keeps a list of the recipes and a short color summary.
- `scripts/eval-tool.ts` runs the server's tools against a fake Datawrapper API (no token, no quota) and logs every call, so agents with only a shell can be evaluated; `evals/skills-tasks.json` has seven tasks for it.
- New hint: a rest category ("Other", "Sonstige", "No data" …) with a color of its own.

### Rules where agents read them

Agents built most eval charts from the tool schema alone, without opening a skill. The rules they need most now sit in the schema and in error hints:

- Field descriptions state them as facts: `series_colors` (about 7 colors, grey for rest categories), `highlight`, `title` (a sentence with a verb, about 80 characters), `intro`, `group_slices` (up to 5 slices), `color_scale` (steps vs. continuous, which breaks show what), and `type` (which forms are recipes).
- Asking for a form that has no type of its own — lollipop, strip plot, beeswarm, ridgeline, population pyramid, forecast, confidence band, slope or bump chart — returns what it is built from and where the steps are, instead of "Unknown chart type".
- The server instructions list the rules agents miss most.

### Usage statistics (HTTP)

- **Each user is counted once, also across restarts and deploys.** Users are counted through keyed hashes of the user id (HMAC-SHA256, key `STATS_SECRET` or derived from `OAUTH_SECRET`) instead of a random salt per process: one hash per day and a separate one per month, which cannot be linked to each other. Before, everyone active before and after a restart was counted twice that day.
- **Nothing is lost on a deploy.** A server that shuts down sends its counts to its successor (`POST /stats/handover` on its own public URL, bearer token derived from the statistics key), once at the signal and once after the last request. Before, everything since the last hourly collection was gone, and a `fly secrets set` lost up to an hour. A crash still loses what was not collected. `STATS_DIR` keeps the counts in a directory that all processes share instead.
- **Distinct users per month** (`months` in `/stats`, a tile and a table in the dashboard).
- **Admins:** `STATS_ADMIN_USERS` marks the operator's own Datawrapper user ids. They are counted like everyone else and every count is also reported as `excludingAdmins`; the dashboard has an "Exclude admins" switch. `STATS_EXCLUDE_USERS` still leaves accounts out entirely.
- `/stats` lists in `includes` the earlier processes whose counts it reports; the collector drops their segments, so a day has one segment again. It answers 503 while the store cannot be read.
- Two days after a day or month has ended, its hashes are deleted and only the counts remain.
- `STATS_FILE` is deprecated: its counts are taken over into the directory `<STATS_FILE>.d`.
- The privacy policy describes the hashes and their lifetime.
- `collect-stats.ts dashboard --file F` shows a local file (launch config `stats-dashboard-local`).

## 2.4.0 — 2026-11-30

### Locator maps

- **Pie markers:** point markers take `pie: {value, start, direction, background}` and become a two-color icon in the editor's own pie shape (share 0–1, start angle, clockwise or counter-clockwise, color of the unfilled part). `stroke` outlines any point icon.
- **Hatch spacing:** areas, circles, boundaries and GeoJSON polygons take `pattern_width` and `pattern_gap` (before fixed at 3 px each); circles take `stroke_width`.
- **Marker groups:** `group` sorts markers into named groups in the editor's marker list.
- **Stable views:** the saved view now carries `fit` bounds that match center, zoom and height (the same bounds the editor saves). Without them, opening the map in the editor could re-derive and save a different view.
- The markers description and the locator-maps skill state the draw order: earlier areas are drawn on top of later ones.

### Flags

- Flag codes like `:de:` are found anywhere in a label (`Germany :de:`, `:gb-sct: Scotland`), as Datawrapper replaces them there too.
- Bars, dot, range and arrow plots get the same hint as tables when labels contain flag codes but flags are off.
- The descriptions of `replace-flags` and `style.flags` no longer claim that country names are replaced.

### Viewer

- Active toolbar options (Desktop/Mobile, Light/Dark) get an accent tint, ring and bold text; inactive ones are muted. "Chart only" shows a check box. Before, the active option was hard to see in dark hosts.

### Hosting

- **`STATS_EXCLUDE_USERS`:** comma-separated Datawrapper user ids left out of the usage counts, e.g. the operator's own (HTTP).
- The Docker build stage uses Node 26 (runtime stays on distroless Node 24).

## 2.3.0 — 2026-11-30

### Hosting and deploy

- **Graceful shutdown.** On `SIGTERM`/`SIGINT` the HTTP server stops taking connections, lets running requests finish for up to 25 s (`SHUTDOWN_TIMEOUT_SECONDS`), then logs and flushes the usage counts and exits. Before, a deploy cut off running tool calls (a create with its preview can take 25 s) and could leave half-made charts behind. A second signal exits at once. `fly.toml` sets `kill_signal = "SIGTERM"` and `kill_timeout = "30s"`.
- **Deploys without downtime:** `fly.toml` uses the blue-green strategy; the old machine serves until the new one passes `/healthz`. Usage snapshots stay correct: they are kept per server instance, so nothing is counted twice; what the old machine counts after the pre-deploy snapshot is in its `[stats] shutdown …` log line.
- **Deploy only after green tests.** `deploy.yml` runs lint, typecheck, build and tests before it builds the image; `FLY_API_TOKEN` is only used in jobs of the `production` environment. The smoke test after a deploy waits until `/healthz` reports the released version, checks HSTS and calls `initialize` and `tools/list` on `/mcp` (401 with resource metadata without a token) — also runnable by hand: `scripts/smoke-test.sh <url> [version]`.
- **CI builds the Docker image**, starts it, runs the smoke test and checks that it exits cleanly on `SIGTERM`. Base images are pinned by digest and kept current by Dependabot. The GeoIP download is checked against well-known addresses (DB-IP keeps only two monthly files, so it cannot be pinned; a failure still only warns).

### Security

- **`Strict-Transport-Security`** (one year, subdomains) on every response when `PUBLIC_URL` is https.
- **Secret rotation without logging users out:** `OAUTH_SECRET_PREVIOUS` (comma-separated) keeps tokens and registered client ids of earlier secrets valid while new ones use `OAUTH_SECRET` (README → Self-host).
- **Token decryption accepts only `dir` + `A256GCM`**, the algorithms the server issues.
- **`GET /authorize` is rate-limited** like the other OAuth endpoints (a new https `client_id` there fetches its metadata document); failed metadata fetches are remembered for a minute.
- **Rate limits group IPv6 addresses per /64**, so rotating addresses within one allocation does not escape them. When more than 10,000 clients are tracked, idle buckets are dropped first and limited ones last, so a flood of new addresses cannot reset another client's limit.
- `/token` requests without `client_id` are logged with the client's name (checked when present, as before), to learn whether it can be required as OAuth 2.1 asks of public clients.

### API robustness

- **Every Datawrapper request has a timeout** (30 s, `DW_REQUEST_TIMEOUT_MS`; synchronous exports three times as long), combined with the MCP cancellation signal. A hanging request now ends with an error that says so instead of blocking the tool call. The HEAD check for auto-published images and OpenStreetMap boundary lookups have timeouts too.
- **`Retry-After` is read as seconds or as an HTTP date.** The client waits at most 30 s on its own; a longer wait ends with an error that names the time to retry. Backoff between retries has ±25 % jitter.
- **A `429` is retried for POST requests too** (Datawrapper did not process them). A POST that got a 5xx is still not repeated, since it may have created a chart and used quota.
- **OpenStreetMap lookups stay at one request per second, also under concurrent calls** on the shared HTTP server: request slots are handed out in order instead of racing on a timestamp, waiting stops when the call is cancelled, and lookups go through the server's injected `fetch`.
- **Caches evict the least recently used entry**; overwriting a key no longer evicts another one. When several calls wait for the same basemap or boundary, cancelling one no longer cancels the shared request for the others (it stops only when every caller has given up).
- **Region matching** loads the values of all basemap keys in parallel, folds them once per key, and computes spelling suggestions only for the first 25 unmatched values (the ones tools show).
- **Input limits:** `data.csv` up to 5,000,000 characters, `data.rows` and each `data.columns` array up to 50,000 entries, at most 1,000 columns; `hide_columns`, `show_columns` and `column_types` up to 1,000 entries, `axes` up to 50 roles, `custom_fields` up to 100 fields. Larger input is rejected with a hint before anything reaches Datawrapper. `/mcp` on the HTTP server accepts bodies up to 12 MB (413 with a JSON-RPC error above).

### Quota

- **Publishing reuses the last preview.** A publish only bumps `publicVersion`, `lastModifiedAt` and the stored embed codes (verified live), so `publish_chart` now renders the chart as it was before publishing and gets the image from the preview cache instead of spending an extra export.
- **Copying more than 5 charts asks first.** `copy_chart` with more than 5 `chart_ids` and `copy_folder` on folders with more than 5 charts show a confirmation dialog naming the number of create operations (or take `user_confirmed: true` after the user agreed).
- A `402` from Datawrapper explains that the monthly API quota is used up and when it resets.

### Fixes

- `search_charts` resolves type aliases (`type: "bar"` finds `d3-bars` charts); before, only exact type ids matched.
- `get_chart` with `include: ["embed"]` no longer fails as a whole when the embed codes cannot be loaded.
- When Datawrapper cannot fetch a new external data URL right away, `create_chart` / `update_chart` say so in a warning instead of staying silent.
- `match_regions` reports a basemap without region keys clearly instead of failing with a TypeError.
- Tool annotations: `update_chart` and `publish_chart` are no longer marked idempotent (annotations append, every publish is a new version), and `export_chart` is no longer marked read-only (`save_to` writes files).
- Invalid numbers in `PORT`, `RATE_LIMIT_PER_MINUTE`, `TRUST_PROXY_HOPS` or `STATS_MIN_COUNTRY_USERS` log a warning and use the default; before, a value such as `RATE_LIMIT_PER_MINUTE=abc` silently turned rate limiting off.
- The export timeout message names the configured timeout instead of always “2 minutes”.
- README: `DW_PREVIEW=auto` behaves like `always` (it did already); options were learned from ~2,500 public charts (not ~3,000).

### Internal

- Shared `chartId`, `user_confirmed` and confirmation handling in `src/tools/util.ts`; removed unused helpers; `.scratch/` and `.claude/worktrees/` are git-ignored, and local tooling folders stay out of the Docker build context.

## 2.2.0 — 2026-11-30

- **New landing page for the hosted server.** `/` is now a full product page: logo and favicon, navigation, a GitHub button with the star count, a hero with the chart viewer, features, setup steps, the chart gallery, copy-ready instructions for every client, the server's real tool list, security notes and an FAQ, plus Open Graph and structured data. The privacy, sign-in and error pages share the new design (sign-in and error pages without navigation). All files are self-hosted from `public/` (generated by `scripts/gen-site-assets.ts`), so visitors' browsers contact no third party; the only script is a small inline one for copy buttons and tabs, allowed by its hash in the Content-Security-Policy. The star count is fetched by the server from the GitHub API at most once an hour.
- **`GET /stats` reports `instance` and `startedAt`**, a random id and start time of the process whose in-memory counts it returns, so a collector can tell the counts before and after a restart apart.
- **The public instance's usage counts survive deploys.** `stats.yml` copies them hourly, and `deploy.yml` once more right before the new version goes live, into an AES-256-GCM encrypted file on the `stats` branch (`scripts/collect-stats.ts`; read with `node scripts/collect-stats.ts show`). Deploys now build the image first, then collect, then switch.
- **`npm run stats`** opens a local dashboard on `127.0.0.1` with users and tool calls per day, the top tools, clients and countries, and days with restarts. Its “Fetch latest” button starts the stats workflow through the `gh` CLI, waits for it and reloads.

## 2.1.1 — 2026-11-30

No changes to the server's behaviour.

### Releases

- **Every GitHub release now publishes itself.** `release.yml` checks that the release tag, `package.json`, `server.json` and the CHANGELOG agree, runs lint, typecheck, build and tests, then publishes to npm through Trusted Publishing (with provenance) and, once npm serves the version, to the MCP Registry — both through GitHub's OIDC identity, without stored tokens. This is the first release published that way.

### Security

- `SECURITY.md`: report vulnerabilities privately through GitHub security advisories; scope and supported versions. Private vulnerability reporting, Dependabot alerts and security updates, CodeQL code scanning and secret-scanning push protection are enabled for the repository.
- The README and skill-reference generators escape backslashes before table separators (CodeQL `js/incomplete-sanitization`; generated output unchanged).

### Dependencies

- TypeScript 7.0.2; GitHub Actions updated (still pinned to commit SHAs).

## 2.1.0 — 2026-11-29

From a security audit focused on users' accounts. No breaking changes for normal use; new
confirmations appear for permanent deletion and new live-data URLs.

### Hosted server (OAuth)

- **Consent page shows who is really asking.** A client is named by the domain that published its metadata document ("The app from vscode.dev"); names chosen by dynamically registered clients appear as "An app calling itself “…” · unverified". Only built-in well-known clients (claude.ai) carry a "verified" badge. The redirect target is shown prominently, with a warning for every client that is not well known. Before, any site could publish a metadata document named "Claude" and get a "verified client" badge.
- **Connections end 180 days after sign-in.** Refreshing no longer extends a connection forever; afterwards the client signs in again. Existing refresh tokens count from their issue time.
- **Metadata documents are fetched safely.** The DNS answer is checked and pinned for the connection (no DNS rebinding), private/reserved IPv4 and IPv6 ranges (incl. IPv4-mapped, NAT64, 6to4) are refused, responses are capped at 64 KB while streaming, and redirect URIs in metadata documents follow the same rules as registrations.
- The HTTP server no longer falls back to the operator's `DATAWRAPPER_API_KEY` for authenticated callers (only `MCP_AUTH=none` uses it).

### Tools

- **`delete_chart` with `permanent: true` needs the client's confirmation dialog**; the model-set `user_confirmed` flag only covers moving to the trash.
- **`create_chart` / `update_chart` ask before Datawrapper fetches a new external URL** (`data.external_url`, `external_metadata_url`, or the same keys in raw `metadata.data`), because its servers then request that address repeatedly. URLs the chart already uses need no confirmation.
- **Optional token scopes.** Only `chart:read` `chart:write` `folder:read` `folder:write` are required; `team:read`, `auth:read` and `auth:write` are optional. `open_in_editor` falls back to the normal editor link without `auth:write`.
- `get_comments` labels comment texts as content written by others; the server instructions treat chart data, comments and external data as content, not instructions, and keep one-time editor links for the user only.
- `export_chart(save_to)` stays inside the export directory also through symlinks, works with Windows paths and replaces existing files only with `overwrite: true`.
- Chart resources (`datawrapper://charts/{id}`) accept only chart ids; ids in API paths are URL-encoded.

### CI

- All GitHub Actions are pinned to commit SHAs (the deploy job used `setup-flyctl@master` next to the Fly API token); Dependabot keeps actions and npm dependencies current.

## 2.0.2 — 2026-11-29

### Hosted server

- **Cursor can connect again.** The consent page no longer sets a CSP `form-action` directive. Browsers apply it to every redirect after "Connect", including the client's own hops: Cursor's callback on `www.cursor.com` forwards to `cursor.com`, which was not on the list, so Chrome blocked the sign-in. The form only posts to the server itself; `default-src 'none'` and escaped output still protect the page.

## 2.0.1 — 2026-11-29

No code changes: the server works exactly as in 2.0.0.

### Registry

- **`server.json` lists icons** for the MCP Registry and the directories built on it: 256 × 256 PNGs in light and dark variants (`docs/assets/icon-256-light.png`, `docs/assets/icon-256-dark.png`, each under 10 KB so they also fit ChatGPT's custom connector dialog).

## 2.0.0 — 2026-11-29

No breaking changes: the hosted URL, `npx -y datawrapper-mcp` and all tools work as in 1.5.0.

### Hosted server

- **Anonymous usage statistics.** The HTTP server counts per UTC day: requests, tool calls per tool, distinct users, and distinct users per MCP client and per country. Users are counted through an HMAC with a salt that lives only in memory and changes daily; no IPs, hashes or per-user records are stored. The country is looked up once at sign-in from the browser IP (offline DB-IP Lite database, fetched in the Docker build by `scripts/fetch-geoip.ts`) and kept only inside the encrypted tokens, because claude.ai and ChatGPT call the server from their own data centers. Countries with fewer than `STATS_MIN_COUNTRY_USERS` (5) users are reported as `other`.
- **`GET /stats`** returns the daily counts as JSON with `Authorization: Bearer $STATS_TOKEN` (off without the secret); a summary line is logged at the end of each day, and `STATS_FILE` keeps the counts across restarts.
- The privacy policy describes the statistics.

### Docs

- README links the Glama listings of the server and the hosted connector (score badges).

## 1.5.0 — 2026-11-29

**Datawrapper MCP V2 is now hosted:** add `https://datawrapper-mcp.alpacatools.org/mcp` to Claude, ChatGPT, Cursor, VS Code or any MCP client and sign in once with your Datawrapper token — no install. Running locally via `npx` works as before.

### Hosted server

- **Public instance at `https://datawrapper-mcp.alpacatools.org/mcp`** (Fly.io, Frankfurt), verified end to end in claude.ai: sign in with a Datawrapper token on the consent page; the token lives only in encrypted connection tokens.
- **`/privacy`** — a privacy policy for the HTTP server (or a redirect to `PRIVACY_URL`), and **`IMPRINT_URL`** for the operator's legal notice. Both are linked from the consent, error and new HTML landing page (`/`; plain text for non-browser clients).
- **"Connect" on the consent page works in browsers.** Its CSP allowed form targets only on the server itself, and browsers apply `form-action` to the redirect back to the client (claude.ai, loopback, custom schemes), so the sign-in was silently blocked. The client's redirect target is now allowed.
- **claude.ai can connect from cloud hosts.** Fetching its client metadata document (`https://claude.ai/oauth/mcp-oauth-client-metadata`) can be refused by Cloudflare from hosting IPs (HTTP 403, "Unknown or invalid client"). Requests now send a `User-Agent`, and for claude.ai a built-in copy of the published document is used when the fetch fails.
- **README leads with the hosted server:** quickstart, per-client setup (claude.ai, Claude Code, ChatGPT, Cursor, VS Code, Windsurf, Codex, Goose) and one-click buttons use the URL; running locally via `npx` moved to its own section.
- **`/healthz` answers for any `Host`** so platform health checks pass; every other route keeps the DNS-rebinding check.
- **Deployment:** `fly.toml` (one always-on machine) and a Deploy workflow that ships each published release and smoke-tests the endpoints. `server.json` lists the remote.

### Fixes (verified live)

- **Line and area year axes** repeated every year ("2020 2020 2020 2020 2021 …"): Datawrapper places quarterly ticks on a few years, and the year format alone repeated them. Yearly data on `d3-lines`, `d3-area` and `multiple-lines` now gets ticks on whole years (every 1, 2, 5, 10, … years, at most 11) unless `style.x_ticks` or `custom-ticks-x` is set. Column charts label each bar and were not affected.

## 1.4.0 — 2026-11-29

Most of this release comes from rebuilding 51 complex charts of the Datawrapper River (the 48 "Our favorites" on page 1 plus 8VHD9, LymRc and cErgH). Their metadata and published data were run through the server's data pipeline and option checks; every gap was rebuilt live and checked with rendered previews. `npm run river-benchmark` repeats the analysis (51 charts: 28 findings before, 18 after, none new).

### Fixes (verified live)

- **Decades stay labels.** `1920s`, `’90s`, `1990er` were read as numbers with the unit " s" (the labels became 1920, 1930 …), and stacked bars refused the data.
- **Codes keep leading zeros.** FIPS/ZIP/AGS columns such as `01001` stay text (they were uploaded as `1001`).
- **Numeric region keys color the map.** Choropleths keyed by numeric codes (IBGE, ZIP `10001`, seat numbers) stayed grey; the key column is now sent as text, also for custom basemaps.
- **The region column is matched, not guessed.** Without `map.region_column`, text and code columns are tried against the basemap and the best match is used (the first text column was often a state or party).
- **Scatter year axes** showed months or repeated years ("Jan 2023", "2022 2022"); years are numbers with whole-year ticks now.
- Annotations on time-of-day axes keep the time (`2025/01/01 06:43`, the time was dropped).
- Table rows only moved to the top/bottom with `moveRow: true` (documented in the option docs).
- Unmatched numeric codes no longer get "did you mean" suggestions one digit apart.

### Confirmations

- **`user_confirmed: true` works in clients that cannot show a confirmation dialog.** The Claude desktop app advertises elicitation but declines every dialog on its own in sessions that cannot display it, so `delete_chart`, `publish_chart`, `unpublish_chart`, `delete_folder` and `add_comment` were cancelled even after the user agreed in the chat. The flag now counts as the confirmation (the dialog is shown only without it), and a declined dialog says how to continue. `DW_REQUIRE_ELICITATION=true` still accepts only the dialog.

### Data

- **Durations** (`2:21:33`) are uploaded as seconds and shown as `h:mm:ss` (`00:00:00`) on scatter axes, bar labels, line axes, tooltips and tables, with ticks on whole minutes.
- **Times of day**: line charts within one day get an hour axis and tooltips (`H:mm`).
- Chart recommendations recognise ZIP, GEOID, FIPS, municipality and district columns (numeric codes included) as map keys.

### Maps

- `map.patterns`: hatch choropleth regions by a second column (`diagonal-up`, `diagonal-down`, `horizontal`, `vertical` — the only types Datawrapper draws), with their own legend.
- Text annotations on choropleth and symbol maps by `lon`/`lat` (with arrows and circles); range/line annotations on maps are reported and skipped.
- `map.hemicycle`: parliament seat charts — party/seat rows become one dot per seat on a generated basemap, optionally hatching some seats (gains).
- Locator maps: `boundary` markers outline administrative regions by name (OpenStreetMap Nominatim, max. 1 request/s, cached; the note names the OSM object), `pattern` on areas/circles/boundaries/GeoJSON, `show_on: "desktop"|"mobile"` on every marker, `label_style: "box"`, and legend items for lines (`width`, `dashed`) and areas (`opacity`, `pattern`, `stroke`).
- The editor's region inset (city outline) cannot be set through the API (it is built in the editor); the skill says so.

### Charts and tables

- `style.ridgeline`: ridgeline (joy) plots on line charts — offset base columns, fills, invisible base lines and ridge labels. Values are scaled to two decimals because Datawrapper's area fills hang the renderer with more (verified); more than 15 ridges warn (25 × 300 points timed out).
- `style.area_fills`: `step-after`/`step-before` interpolation and up to 60 fills.
- `style.table.rows` (pin to top/bottom, bold, italic, color, background, size, borders) and `style.table.columns` (alignment, fixed width, bold, sorting, borders).

### Chart viewer (MCP App)

- **"Chart only"**: a toggle next to Light/Dark hides title, description and footer; it carries over to width/theme switches and the PNG export. `preview_chart` takes `plain: true` for the same export without header and footer; plain and full previews are cached separately.

### Skills

Recipes for ridgelines, durations, time-of-day axes, calendar strips, hatching, map annotations, seat charts, boundaries, per-screen markers and table row styles.

### README and tooling

- **Gallery**: 12 showcase charts from real, sourced data (NASA, OMB/FRED, Eurostat, Our World in Data, Destatis via Wikidata, OpenStreetMap), each one `create_chart` call combining several features — reference lines, arrow annotations, area fills, small multiples from pivoted long data, overlays, flags, a population pyramid, stacked totals, a bubble scatter with trend line, a range plot, a table with sparklines/bars/heatmap, a choropleth matched from German country names, a spike map and a tilted 3D locator map. `scripts/gen-readme-gallery.ts` also rewrites the README gallery table (`--readme` does only that) and takes per-chart export options; the data lives in `scripts/gallery-data/`.
- The MCP App screenshot shows a wide line chart (Mauna Loa CO₂ record) in "Chart only" mode, light and dark.
- `scripts/river-benchmark.ts` (`npm run river-benchmark`): runs the local checks on the River charts in `scripts/river-benchmark.ids.txt`; downloads are cached in `.river-cache/` (gitignored), only ids are committed.

## 1.3.0 — 2026-11-29

Aligned with all 254 pages of the Datawrapper user docs (datawrapper.de/docs). Every page was compared with the code, the option snapshots and the skills; behaviour the docs describe was checked against the live API with rendered previews before it was built. Where the API differs from the docs, the server follows the API.

### Fixes (verified live)

- **`0%` does not multiply by 100.** Datawrapper's `0%` only appends a sign (7 → 7%). Skills, option docs and the `number_format` description said otherwise; 0–1 shares need `number_divisor: -2`.
- **Sorting grouped and stacked bars** works (`sort-bars` + `sort-by`); it was rejected as unsupported. `sort_by` picks the value column.
- **Pies sort ascending** with `sort: "asc"` (it always sorted descending).
- **Dot plots highlight columns** with `highlighted-series` (the others turn grey, highlighted dots get value labels); `highlighted-values` did nothing.
- **Scatter plots color by the color column.** API charts need a category map; colors are now assigned from the theme palette (`series_colors` still wins), and sizes use `size: "dynamic"`.
- **Column charts hide the grid** with `grid: "off"` (`"hide"` was ignored).
- **Symbol maps without lat/lon** are rejected before any API call: Datawrapper draws no symbols for region names or codes (it geocodes only in the editor).
- `dw-black` is not a locator map style (it rendered as light) and was removed.
- Grouped, stacked, split and bullet bars and range plots: highlighting rows bolds their label — the warnings said it was ignored.
- Split bars no longer get a forced color key (each column is labelled); their registry text said each column has its own scale (it is shared by default).
- Election donuts show every party in data (seating) order: no "Other" group after 5 parties, no sorting by size.
- `data.transpose` follows type changes (also back to false) and applies to live data; replacing data clears editor cell edits (`data.changes`) and formats of removed columns.
- `style.legend` keeps the legend's title and position on updates and also switches the size legend of symbol maps; column and line charts use their own legend keys (`categoryLabels`, per-line `colorKey`).
- `number_format` also formats map and table legends.
- Line charts over a few years label the axis `YYYY` (Datawrapper showed "Jan 2018, Apr …").
- Scatter annotations anchor on the x/y columns (labels of reference lines landed far off the plot).
- Text annotations: `dy` < 0 moves up (documented).
- `delete_folder` moves subfolders and charts to the parent folder before deleting, like the Datawrapper app (the API alone deletes subfolders).
- `search_charts`, `export_chart` (`full_vector`), `get_embed_code` (all embeds are transparent; `color-scheme: dark`) and `google_sheet` (refreshes in the editor only; live data via `external_url`) describe what Datawrapper does.
- Locator maps: the fitted view handles routes across the antimeridian and great-circle arcs (Tokyo–San Francisco is shown over the Pacific).
- Custom basemaps: 2 MB limit (was 5 MB) with a warning above 500 KB; the option docs had wrong keys for tables, symbol shapes, color scales, small multiples, pies and scatter axes.

### Data preparation

- Numbers in every style are cleaned: thousands separators (`1,234`, `1.234`, `38 394 105`, `1'234`), currency and units in cells (moved into `number_prepend`/`number_append`), footnote markers (`28.4†`, `1,303[1]`) and `n/a`/`k.A.`/`..`. Like Datawrapper, a column counts as numeric when ≥ 90 % of its cells parse; the rest is reported and emptied.
- Years in value columns (prices, counts) stay numbers; only the first column or a date-like header becomes the time axis.
- More date formats (ISO weeks, `2013 3`, `1999 11 29`, dashed US/EU dates); unambiguous day dates are converted to ISO, ambiguous ones (`3/4/2012`) are flagged.
- **`data.pivot`** turns long data (Year, Country, Value) into one column per series; long data without it is detected with the exact pivot to use. Tables with years as headers are transposed for line charts.
- Title rows above the header and second header rows are reported; empty header cells stay empty in tables (merged headers).
- More than 10,000 rows is a warning, not an error (Datawrapper has no hard limit).
- New fields: `transpose`, `column_types`, `hide_columns`/`show_columns`, `computed_columns` (Datawrapper formulas, checked against the column keys), `custom_fields`.

### New style options (verified with rendered previews)

- Bars/columns: `overlays` (targets and error ranges), `totals` (stacked), `group_by`, `color_by`, `value_label_position`, `label_position`, `bar_thickness`, `bar_gap`, `mirror` (population pyramids), `independent_scales`, `flags`.
- Lines: `area_fills`, `band` (confidence band), `series_styles` (width incl. invisible, dash, symbols, direct label/legend/none), `step-after`/`step-before`, `line_symbols: "both"`, `x_ticks`.
- Small multiples: `panels` (per row, mobile, minimum width, sort, labels in every panel); `sort` orders the panels.
- Scatter: `trend_line`, `custom_lines` (lines, areas, functions with color/dash flags), `symbols`, `size_legend`, `axis_position`, `labels`; `log_scale` and `grid` per axis.
- Pies/donuts: `group_slices`, `center_label`, `slice_labels`, `as_percent`, `donut_hole_size`, `pie_size`.
- Tables: `table` (mini bars, sparklines, flags, mobile columns, minimum widths, heatmap without values, Markdown, search, pagination, sticky first column, merged headers).
- Maps: `legend` as an object (title, position, custom labels), `color_scale.breaks` as your own values, `color_scale.interpolation`.
- All: `plot_height: {ratio}`, `tooltip: false`, `hide_title`, `share_buttons`, `dark_mode: "auto_keep_colors"`.

### Maps

- Choropleth/symbol maps: `map.crop_to_data`, `hide_empty`, `zoomable`, `padding`, `labels` (places or a label column), `mini_map` (globe or region inset), `symbols` (shape incl. spikes and arrows, size, opacity, outline, multiply), `group_symbols`. Negative symbol sizes are reported.
- Custom basemaps accept GeoJSON (converted locally); projected files are rejected with the mapshaper fix.
- Locator maps: `circle` (radius in km) and `geojson` markers, multi-part lines and areas, outline-only and dashed areas, `exact_shape`, line opacity and widths up to 20, labels with 9 positions, offsets and a number/letter in the icon, `map.view.height`, `map.projection: "globe"`, `scale_unit`, `place_labels`, inset options. At most 500 points and 2 MB of markers are checked locally.

### Annotations

- Arrows with curves, triangle heads, circles and padding; `underline`; `mobile: "only"`; striped ranges (`pattern`) for forecasts.

### Publishing and organizing

- `get_embed_code`: `logo_id`, fixed `height` for `fitchart`, and the static PNGs Datawrapper creates on every publish (`full.png`, `plain.png`, `plain_s.png`), listed when they exist (verified live).
- `export_chart(format: "zip")`: self-hosting package. It needs the token scopes visualization:read and theme:read; without them Datawrapper answers 403, which the server now explains (verified live; the package itself is untested for lack of such a token).
- `create_chart` takes `team_id`/`workspace`; `copy_chart` copies into another workspace; `whoami` marks the primary team and shows team defaults; theme and language default to the team/workspace settings.
- `dual-axis` and `waterfall` are Business/Enterprise chart types: asking for them explains this and suggests alternatives (they are listed in `describe_chart_type`).
- 403 hints mention read-only roles and team rules.

### Checks (warnings, no quota)

Column charts beyond 300 time periods / 100 categories (not drawn), line charts above 1,000 points, truncated bars, log scales with values ≤ 0, dot plots with more than 3 dots, backwards arrows, pies that are not one whole, tooltip templates (unknown or upper-case column keys, `+` instead of `CONCAT`, links without `sticky`), colors that look alike for colorblind readers, non-monotonic sequential scales, diverging data without a center, tables with a heatmap but no legend, `<sup>`/`<sub>` (break exports), `http://` images, links in bylines, unknown locales (`en-UK`), `$` in non-USD locales, Markdown or flag codes in tables, coordinates in degrees/minutes or swapped, JSON as live data, stale alt text after data updates. Kosovo matches its codes (`XKX`, `KOS`, `UVK`).

### Skills

All eight skills gained the docs' guidance: data checklist and date formats, live-data schedule, recipes (confidence bands, forecasts, error bars, population pyramids, dots-only series), color keys in titles, native highlighting per chart type, annotation placement, embedding (script embed first, dark mode, CMS notes, static images), alt-text formula, map crops/labels/insets/clustering/negative values, locator mobile and layering rules, table sort keys, double headers and sparklines, organizing in teams.

### Tooling

- `scripts/harvest-catalog.ts` also records nested option shapes (`columns.*.sparkline.type`, `text-annotations[].connectorLine.type`, …) so sub-fields are documented from real charts.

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
