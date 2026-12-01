# Security scan, November 2026

A whole-repository scan with the [Claude Security](https://claude.com/claude-code) plugin for Claude
Code, followed by a round of suggested patches. The patches that passed review were merged in
[#39](https://github.com/JohnnyTheTank/datawrapper-mcp-v2/pull/39) and shipped in 2.7.0.

![Security scan: 33 findings and 16 patches for $453 in API costs. Table of agents, tokens and API
costs per step: in total 408 agents, 752 million tokens and $453; the most expensive steps were the
patch generators ($104), the main session ($95) and the scan's verification panel
($78).](assets/security-scan-2026-11.png)

## At a glance

| | Scan | Patch round | Total |
|---|---|---|---|
| When (UTC) | Nov 30, 2026, 20:18–21:44 | Dec 1, 2026, 09:14–14:11 | |
| Wall-clock time | 85 min | 4 h 57 min | 6 h 22 min |
| Agents | 244 | 162 | 408 (incl. report redaction and the main session) |
| Tool calls | 3,999 | 4,134 | |
| Tokens | 155 M | 256 M | 752 M (incl. the main session) |
| Newly processed tokens | 15.4 M | 18.1 M | 36.0 M |
| Output tokens | 2.8 M | 4.9 M | 8.3 M |
| Cost at API list prices | $147 | $211 | $453 |

- **Target:** commit `b0368fb` on `main`, 359 tracked files, effort `medium`, no scope filter.
- **Model:** Claude Opus 5.5; only the report redaction and two scan calls ran on Claude Sonnet 5.5.
- **Coverage:** the inventory split the code into 16 components, each reviewed by its own researcher,
  plus a sweep over all files, 51 follow-up researchers for places earlier ones flagged and one extra
  researcher each for `src/http` and `src/tools`, where flaws had been fixed before. Tests, docs,
  static assets and research data were left out on purpose. All 77 researchers returned.
- **Verification:** every candidate finding went to an independent verifier panel (163 agents) before
  it reached the report.

## Findings

33 findings: 0 critical, 1 high, 28 medium, 4 low. Almost all of them are denial of service: the
hosted server runs as a single Node process on a 512 MB VM, so one request that blocks the event loop
or fills the heap affects every user.

| Kind | Findings |
|---|---|
| Quadratic or worse algorithms on unbounded input | 11 |
| Allocation without limits | 10 |
| Regular expressions with quadratic backtracking (ReDoS) | 5 |
| Confirmation dialogs that can be spoofed or truncated | 2 |
| Incorrect comparisons | 2 |
| Other (DNS stalls, shared rate-limit bucket, DNS oracle) | 3 |

## Patches

Each finding went to a patch generator, then to a verifier that ran the tests and a fresh researcher
that looked for ways around the fix, with at most one revision round. A patch was written only if the
verifier passed it with confidence on all three claims (targeted, no new vulnerability, behaviour
unchanged) and the researcher found no open attack path.

- **16 patches written** (12 on the first attempt, 4 after a revision) and merged in #39:
  - the high finding: `find_basemap` query expansion that doubled per number word;
  - ReDoS fixes in footnote, Markdown, tooltip-placeholder, table-row and Google Sheets URL handling;
  - bounds for spelling suggestions, visualize-key checks, `map.patterns` matching and TopoJSON
    preparation;
  - a byte budget for the per-user basemap value cache, and one 4 MiB `/mcp` body limit shared by the
    app and the SDK (before, the app parsed up to 12 MB);
  - a separate c-ares resolver for client metadata lookups, a fallback bucket on `POST /token` for
    requests carrying a code or refresh token this server issued, and the same error for private and
    unresolvable metadata hosts;
  - the permanent-delete dialog no longer shows the raw chart title.
- **17 findings declined** after two attempts: the narrow fix left a sibling path open, or the broader
  fix changed behaviour or opened a new shared-budget denial of service. They remain open and are
  tracked privately.

After merging, `npm test` (570 tests), the type check, lint, the generated README and skill references
and the tool-budget check (133,221 of 133,500) all passed.

## How the numbers were measured

- Tokens and costs are summed from the `usage` fields in the Claude Code session logs of the main
  session and all 407 subagents.
- "Newly processed" means input + cache writes + output; everything else was read from the prompt
  cache, which made up 95% of all tokens.
- Costs use Claude API list prices per million tokens. Claude Opus 5.5: input $4, output $20, cache
  write $5 (5-minute lifetime, used by the subagents) or $8 (1-hour lifetime, used by the main
  session), cache read $0.20. Claude Sonnet 5.5: half of that.
- The main session is the whole conversation: starting the scan, driving the patch round, applying
  the patches, the commit and the pull request.
- The scan phases overlap in time; the patch round ran units in parallel.
- The chart is a Datawrapper table made with this MCP server.
