# Datawrapper MCP V2 (npm: `datawrapper-mcp`) — notes for coding agents

MCP server for Datawrapper on `@modelcontextprotocol/server` v2 (spec 2026-07-28), Zod 4 (`import * as z from "zod/v4"`), Node ≥ 22.12, ESM.

## Commands
- `npm test` — unit + in-process integration tests (fake Datawrapper API via `test/helpers.ts`)
- `npm run e2e` — live API tests (reads `.env`), creates and permanently deletes ~6 charts
- `npm run stats` — local usage dashboard (decrypts the `stats` branch with `STATS_ENC_KEY` from `.env`; uses `gh`)
- `npm run typecheck`, `npm run lint`, `npm run build`

## Rules
- SDK v2 APIs only: `registerTool/registerResource/registerPrompt`, `createMcpHandler`, `serveStdio`, `inputRequired(...)` for confirmations (no `elicitInput`).
- Tools without arguments still declare `inputSchema: z.object({})` (otherwise the handler receives `ctx` first).
- Every tool: description starts with "Datawrapper:", has all four annotations, returns `isError` results with a fix hint (wrap handlers in `safe()`).
- Tool list size is a cost for every client: `npx tsx scripts/tool-budget.ts` shows it, `test/unit/tool-budget.test.ts` caps it. `create_chart`/`update_chart` take their input through `toolInput()` (`src/tools/schema.ts`): it rejects unknown keys and lets `tools/list` show another schema than the validating one (`compactContentFields` in `src/charts/spec.ts`, the default; `DW_TOOL_SCHEMA=full` shows the nested schemas; `test/integration/schema-variants.test.ts` proves both variants behave the same). Before changing what the tool schemas or `describe_chart_type` tell an agent, compare with the agent evals (`npx tsx scripts/eval/run.ts`, docs/development.md), including a `-search` variant: with tool search a model may see `update_chart` alone.
- Output schemas live in `OUTPUT_SHAPES` (`src/tools/output.ts`) and are attached in `src/server.ts`; keep every field optional or nullable and add a new `structuredContent` field there too. `conformOutput` makes each result fit before the SDK checks it — a mismatch after a write would fail a call that already used quota.
- New `style` fields need no list of chart types: `src/catalog/style-support.ts` derives the supported fields per type from `applyStyle` (add a sample there if `test/unit/style-support.test.ts` reports a field no type supports).
- Validate locally before calling the API — failed calls must not cost quota (500 creates / 1,000 publishes / 3,000 exports per month).
- Option keys differ per chart type. Never hard-code; use `optionsFor(type)` / `pick()` in `src/catalog/style.ts`. Source of truth: `src/catalog/defaults.snapshot.json` (Datawrapper `defaultMetadata`), refreshed by `scripts/harvest-catalog.ts`.
- Datawrapper PATCH is a JSON merge patch: arrays replace, `null` deletes. Annotations are read-modify-write.
- Bars/pies/columns only apply `color-category.map` with `color-by-column: true`; grouped/stacked column charts need `data.transpose: true`; tables default to `format: "0,0"` per column.
- After changing skills or the option catalog run `npx tsx scripts/gen-skill-references.ts`.
- Never log or return the Datawrapper token; the HTTP server keeps it only inside encrypted JWEs.
- Usage statistics (`src/http/stats.ts`, `stats-store.ts`): user ids exist only as keyed hashes (one per day, a separate one per month) inside the store; `/stats`, logs and the `stats` branch carry counts only. Each process writes only its own objects; reports merge all of them. With the default memory store a process hands its objects to its successor on shutdown (`POST /stats/handover`) and `/stats` lists the absorbed processes in `includes`, which the collector uses to drop their segments. Local pipeline check: two local servers → `collect --file` → launch config `stats-dashboard-local`.
- Datawrapper behaviour you find or work around (bug, wrong/missing docs, plan limit, API gap, editor/API difference, quirk) gets an entry in `docs/datawrapper/` in the same change, or an update of `Status`/`Last verified` (format: `docs/datawrapper/README.md`, checked by `test/unit/datawrapper-notes.test.ts`). Write what was seen; unchecked claims are `unconfirmed`.
- Verify visually: render previews of changed chart types (the API accepting a payload does not mean the chart looks right).
- Releases: bump `package.json` + both versions in `server.json` + CHANGELOG `## X.Y.Z`, push, `gh release create vX.Y.Z` → `deploy.yml` (Fly) and `release.yml` (npm via Trusted Publishing, then MCP Registry via OIDC) run automatically; no manual `npm publish`/`mcp-publisher`.
- README tool list is generated: `npx tsx scripts/gen-readme-tools.ts` (CI fails if stale). Gallery images: `npx tsx scripts/gen-readme-gallery.ts` (uses API quota).
- Keep the README short (user-facing). Environment variables, self-hosting details and usage statistics live in `docs/configuration.md` (add new variables there), dev/release/architecture in `docs/development.md`, the security model in `SECURITY.md`. Section headings `Run locally`, `Self-host a remote server` and `Security` are linked from `src/http/home.ts` and `src/http/oauth.ts` — keep their anchors.
- Hosted HTML pages: layout, design tokens and the one inline script in `src/http/site.ts` (CSP allows it by hash, no other scripts or third-party requests), landing page in `src/http/home.ts`, tool groups shared with the README in `src/tools/groups.ts`. Static files live in `public/`, regenerated from `docs/assets` with `npx tsx scripts/gen-site-assets.ts` (needs rsvg-convert, magick, cwebp). Check pages via the `http-oauth` launch config after `npx tsup`.
- MCP App viewer: never embed third-party iframes (Claude blocks `frameDomains`); keep inline height ≤ 900 px and within the host's `containerDimensions.maxHeight` (`INLINE_MAX` in `app/src/main.ts`); test in `app/harness` (host diagnostics: three clicks on the chart id).
- Tool descriptions state facts only — no "never/always/must" instructions (Claude directory review rule); workflow guidance belongs in the server `instructions`.
- Blog research memory: `research/blog/` (ledger `articles.jsonl`, backlog `findings.md`). Check the ledger before analyzing a blog article; pick up new posts with `npx tsx scripts/blog-ledger.ts sync`. Blog claims can be outdated — verify live, in batches (one reused test chart per chart type). Public River charts: `npm run river-scan` checks the next ten per run (ledger `research/river/charts.jsonl`).
