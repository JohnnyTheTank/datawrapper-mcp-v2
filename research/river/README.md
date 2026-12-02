# River scan

The Datawrapper River (`GET /v3/river`) lists public, forkable charts, newest first, many of them
made in the editor and some by teams on paid plans. Their metadata (`GET /v3/charts/{id}`), their
published chart and their published data (`<publicUrl>dataset.csv`, or `dataset.json` with the
markers of locator maps) are readable without quota. `scripts/river-scan.ts` checks the next ten
charts per run for things that may be Datawrapper findings, and records which charts it has seen.

## Run

```bash
npm run river-scan                  # the next 10 charts not in the ledger
npm run river-scan -- --count 25    # more per run
npx tsx scripts/river-scan.ts status
npx tsx scripts/river-scan.ts recheck   # after changing the signal lists: re-evaluate unreviewed charts from the cache
npx tsx scripts/river-scan.ts apply review.json
```

Needs `DATAWRAPPER_API_KEY` (env or `.env`). Only GET requests, no quota. Requests answered with
429 or 5xx are retried with backoff; a chart still not readable stays out of the ledger and comes
up again in the next run.

## Signals

Defined in `scripts/lib/river-signals.ts` (tests in `test/unit/river-signals.test.ts`):

| Signal | Meaning | Check against |
| --- | --- | --- |
| `unknown-type` | Chart type not in the registry (plan-only types: their keys) | PLAN-001, PLAN-002 |
| `unknown-key` | `visualize` key no chart type of the catalog knows | DOC-009, API-013 |
| `other-type-keys` | Keys of other chart types | QUIRK-034 |
| `type-error` | Value type differs from Datawrapper's defaults | QUIRK, DOC |
| `marker-key` | Locator-marker field the server's marker builder does not write | API-013, DOC-004 |
| `publish-key` | Unknown `metadata.publish` key | PLAN-010, DOC-011 |
| `plan-feature`, `attribution` | Footer downloads, logo, PDF/SVG export settings; attribution flags of the embed document | PLAN-003, PLAN-006, PLAN-010 |
| `custom-theme` | Theme not among the account's built-in themes | PLAN-006 |
| `basemap` | Basemap not listed, or `map-key-attr` not a key of it | PLAN-009, DOC-010 |
| `published-drift` | Published chart differs from the API's although the draft was not changed after publishing | EDIT, QUIRK |
| `chart-field`, `metadata-section`, `embed-field` | Fields the API or the embed page did not return before | API, DOC |
| `unreadable` | `GET /v3/charts/{id}` failed | API-007 |
| `server:*` | The server's own data checks (`dataChecks` in `scripts/lib/chart-checks.ts`, on the published data with the editor's cell edits applied): where it would read the data differently than the author | server, not Datawrapper, QUIRK-037 |

Routine signals (`other-type-keys`, `custom-theme`, `plan-feature`, `attribution`) are documented
once and alone do not put a chart into `review`; they still appear in the report and the counts.

## Review

1. Read the report (`research/river/.cache/reports/<time>.md`; the console shows it too).
2. Check each candidate yourself: the chart in the editor or on the CDN, the code, `docs/datawrapper/`.
   Live tests that use quota go in batches (one test chart per chart type).
3. A confirmed finding becomes an entry in `docs/datawrapper/` (Evidence `live`), or updates one.
   Fields that turn out harmless go into `REVIEWED_MARKER_FIELDS` or the known-field lists in
   `scripts/lib/river-signals.ts`, so they stop showing up.
4. Record the review: `apply` with `[{"id": "0p7De", "findings": ["API-007"], "note": "…"}]`
   (status defaults to `reviewed`).

## What is committed

`charts.jsonl`: one line per chart with id, type, scan date, status (`scanned`, `review`,
`reviewed`, `unreadable`), the kinds of signals found, linked `docs/datawrapper/` ids and a note.
No titles, authors, data or values. Chart JSON, data, embed documents and reports stay in
`research/river/.cache/` (gitignored).
