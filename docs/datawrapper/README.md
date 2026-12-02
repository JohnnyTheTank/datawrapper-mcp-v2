# Datawrapper notes

What this project learned about Datawrapper itself while building the server: bugs, missing or
wrong documentation, features a free account cannot test, things the API cannot read or change,
differences between the editor and the API, and surprising behaviour. Each point is one numbered
entry, written so it can be reported to Datawrapper as it stands.

This is a living list. Whoever finds, works around or re-checks a Datawrapper behaviour adds or
updates the entry in the same change (see [Adding an entry](#adding-an-entry)).
`test/unit/datawrapper-notes.test.ts` checks the format.

| File | Prefix | What goes in |
| --- | --- | --- |
| [bugs.md](bugs.md) | `BUG` | Datawrapper does something wrong: render failures, HTTP 500, data or settings silently dropped, misleading errors. |
| [documentation.md](documentation.md) | `DOC` | Datawrapper's documentation (user docs, developer docs, blog) is missing, wrong or outdated. |
| [plan-limits.md](plan-limits.md) | `PLAN` | Features this project cannot test with its free account, and how to test them. |
| [api-gaps.md](api-gaps.md) | `API` | Things the API cannot read or change although it should. |
| [editor-vs-api.md](editor-vs-api.md) | `EDIT` | The editor (app) and the API do different things for the same chart. |
| [quirks.md](quirks.md) | `QUIRK` | Behaviour that is probably intended but surprising, and limits that are easy to miss. |

When an entry fits several files, it goes where a fix would be made (a broken renderer is a `BUG`
even if the docs are silent about it) and links the others in **Sources**.

## Entry format

```markdown
### BUG-003 Unknown dash pattern breaks the line and every later marker

- **Area:** locator-map · **Status:** open · **Evidence:** live · **Last verified:** 2026-11-29 (v1.1.0)
- **Observed:** …
- **Expected:** …
- **Reproduce:** …
- **Server handling:** … (`src/maps/markers.ts`)
- **Reported:** no
- **Sources:** CHANGELOG 1.1.0
```

The first line carries four fields, separated by ` · `:

- **Area:** chart family or part of the product: `api`, `export`, `publish`, `data`, `bars`,
  `columns`, `lines`, `pies`, `scatter`, `tables`, `maps`, `locator-map`, `annotations`,
  `tooltips`, `folders`, `themes`, `account`.
- **Status:** `open` (still the case) · `unconfirmed` (from code or docs, not yet seen live; the
  next live batch should check it) · `fixed upstream` (Datawrapper fixed it; keep the entry and say
  since when) · `cannot reproduce` · `tested` (`PLAN` only: someone with the plan checked it).
- **Evidence:** one or more of `live` (seen against the real API or a rendered preview) · `docs`
  (Datawrapper's docs say so) · `bundle` (read from Datawrapper's own JavaScript or
  `defaultMetadata`) · `blog` (a Datawrapper blog article) · `workaround` (the server works around
  it, the original observation was not recorded) · `inferred` (concluded, not observed).
- **Last verified:** the date (and server version or test round) when the behaviour was last seen,
  or `never` for entries that were never checked.

Then the fields of the category, each as `- **Name:** text`:

| Prefix | Fields |
| --- | --- |
| `BUG` | Observed · Expected · Reproduce · Server handling |
| `DOC` | Docs · Actual · Server handling |
| `PLAN` | Needs · On a free account · How to test · Server handling |
| `API` | Wanted · Today · Server handling |
| `EDIT` | Editor · API · Server handling |
| `QUIRK` | Observed · Server handling |

Every entry ends with:

- **Reported:** `no`, `n/a` (nothing to report, e.g. an intended limit), or the date and where it
  was reported (`2026-12-05 support mail`, a link).
- **Sources:** CHANGELOG versions, `research/blog/findings.md` ids, tests, code. Repository paths
  in backticks must exist; the test fails when a referenced file is moved or deleted, so the entry
  gets updated with the code.

IDs have three digits, grow within each file and are never reused. An entry that no longer holds
keeps its id and gets the status `fixed upstream` or `cannot reproduce`.

## Adding an entry

1. Check the six files for an existing entry (search the endpoint, option key or chart type).
2. Append the entry with the next free id of its file. Write what was seen, not what was guessed:
   if nobody ran it, the status is `unconfirmed`.
3. If the server works around it, name the place in **Server handling** with its path.
4. Run `npx vitest run test/unit/datawrapper-notes.test.ts`.

New candidates come from live tests, the blog research (`research/blog/`) and the River scan
(`npm run river-scan`, `research/river/README.md`), which reads public charts without quota.

## Checking entries live

Live checks cost API quota (500 creates, 1,000 publishes, 3,000 exports per workspace and month).
Collect `unconfirmed` entries and old `Last verified` dates into batches: one reused test chart per
chart type, all candidate settings in one PATCH, metadata read back, one preview export per batch,
test charts deleted afterwards. Update **Last verified** (and **Status**) of every entry the batch
covered.

## Reporting to Datawrapper

An entry with **Observed**, **Expected** and **Reproduce** is a ready bug report. Before sending:
re-check it live (quirks change), strip tokens and private chart ids from the request, and attach
the rendered preview when the problem is visual. Then set **Reported** to the date and channel.
