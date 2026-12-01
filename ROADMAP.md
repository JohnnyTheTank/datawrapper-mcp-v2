# Roadmap

What the project intends to do, and not do, over the next year (through December 2027). Plans change
with the MCP specification and the Datawrapper API; changes to this roadmap are made by pull request.

## Planned

- **Keep up with the platforms.** Follow new MCP specification versions and SDK releases, and refresh
  the option catalog when Datawrapper adds or changes chart options (`scripts/harvest-catalog.ts`).
- **Harden the hosted server further.** Bound the remaining inputs that can cost the shared server
  CPU or memory, building on the [November 2026 security review](docs/security-scan-2026-11.md), and
  add property-based tests (fuzzing) for data parsing and text handling.
- **Measure quality in CI.** Report test coverage in CI and keep statement coverage at 80% or more.
- **Better charts from agents.** Continue the agent evals (`scripts/eval/`) and the backlog of
  findings from the Datawrapper blog (`research/blog/findings.md`): clearer guidance in the skills,
  more local checks before an API call, and chart features the API supports but the tools do not
  yet expose.
- **Chart types of paid Datawrapper plans.** Support creating the chart types that exist only on
  Datawrapper Business and Enterprise plans, such as dual-axis and waterfall charts. Until then, the
  tools describe alternatives.
- **Supply chain.** Keep releases published with provenance, actions pinned by SHA and dependencies
  current through Dependabot.

## Not planned

- **Storing users' Datawrapper tokens or chart data on the server.** The hosted server stays
  stateless: tokens exist only inside encrypted OAuth tokens held by the client.
- **Running the hosted server on several instances.** In-memory rate limits and single-use OAuth
  codes rely on one machine.
- **A separate chart editor.** Detailed editing stays in the Datawrapper editor (`open_in_editor`).
