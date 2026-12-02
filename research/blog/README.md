# Blog research memory

Record of which [Datawrapper blog](https://www.datawrapper.de/blog) articles were analyzed for
improvements to this MCP server, and what came out of it. Not shipped to npm.

| File | What |
| --- | --- |
| `articles.jsonl` | Ledger, one line per article (sorted by slug). |
| `findings.md` | Backlog of improvements derived from the articles, each with source slugs and a live-verification result. |
| `.cache/` | Article text and chart metadata (gitignored — blog content is not committed). |

## Ledger fields

- `status`: `pending` (not looked at) · `read` (full text read) · `scanned` (only the embedded
  charts were analyzed by script) · `skipped` (by rule, reason in `note`)
- `relevance`: `0` none · `1` background · `2` design guidance (skills/checks) · `3` product capability
- `tier`: 1 full read · 2 chart scan, read when the scan flags something · 3 skim · 4 skipped by
  rule (Data Vis Dispatch, team news, book club). An article in several categories takes the lowest tier.
- `findings`: ids in `findings.md` · `charts`: ids of charts embedded in the article · `reviewed`: date

## Workflow

```bash
npx tsx scripts/blog-ledger.ts sync      # new blog posts → pending (never changes existing entries)
npx tsx scripts/blog-ledger.ts status    # what is left
npx tsx scripts/blog-ledger.ts fetch     # article text → .cache
npx tsx scripts/blog-ledger.ts charts    # scan embedded charts of tier 2 articles (read-only API)
npx tsx scripts/blog-ledger.ts apply reviews.json   # merge review results by slug
```

Before analyzing an article, check its ledger line; after analyzing, record status, relevance, a
note and finding ids.

## Rules for findings

A blog article is a hypothesis, not a fact: it may be outdated. A finding only enters the backlog
with a priority after it was verified against today's Datawrapper — first for free (option
snapshot in `src/catalog`, `GET` on existing charts), then live. Live tests are batched to save
API quota: one reused test chart per chart type, all candidate options in one PATCH, metadata
read back, one preview export per batch.

A finding that shows Datawrapper behaving differently than an article says (`changed`), a plan
limit (`plan-gated`) or a failure (HTTP 500, nothing rendered) also gets an entry in
[`docs/datawrapper/`](../../docs/datawrapper/README.md), the project's list of Datawrapper bugs,
documentation gaps, plan limits and API gaps.
