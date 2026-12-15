# Development

Working on the server itself. To use it, start with the [README](../README.md).

## Setup and commands

Node.js 22.12+.

```bash
npm install
npm run dev                 # stdio server from source
npm test                    # unit + in-process integration tests
npm run coverage            # the same with a coverage report; fails below the thresholds in vitest.config.ts (CI runs this)
npm run e2e                 # live tests against Datawrapper (reads .env, cleans up after itself)
npm run lint && npm run typecheck
npm run build               # MCP App (single HTML file) + server
npm run build:mcpb          # Claude Desktop extension → build/datawrapper-mcp.mcpb (after build)
npx tsx scripts/gen-readme-tools.ts       # refresh the README tools section (CI fails if stale)
npx tsx scripts/gen-readme-gallery.ts     # re-render the README gallery (uses API quota)
npx vite --config app/harness/vite.config.ts   # chart-viewer dev harness (http://localhost:5199)
```

## Chart-viewer harness

The harness replays a sample result by default. Open `http://localhost:5199/?live=<chart_id>` to drive the viewer against your local server and a real chart: every button calls the real tools (Publish really publishes), and the token from `.env` stays in the Vite process. `?n=2` mounts two viewers (supersession), `?theme=dark` starts dark, `?fs=0` hides the fullscreen control, `?maxh=640` sends an inline `containerDimensions.maxHeight` (the harness iframe itself stays 900 px high, like the viewer's own limit).

### Host diagnostics

Inline, the viewer card stays within 900 px, or within the host's `containerDimensions.maxHeight` when that is smaller. Claude's docs say the host caps inline apps and clips what exceeds the cap, but give no number. The image gets the height that header, toolbar and notes leave; it is only scaled down, never past its own size, and is otherwise limited by the card width.

Three clicks or taps on the chart id open a hidden panel in the viewer, in every host. It shows what the host reports (name, platform, display mode, `containerDimensions` and how they changed), the iframe height against the content height the viewer sends (`→ host clips N px` when the host cuts the card), and the image size. The buttons switch the card height for a test: `Auto` (the rule above), `500` (the earlier limit) and `900` (ignores `maxHeight`, to see where a host clips). Each host context also goes to the console (`[datawrapper-viewer] host context`).

## Agent evals

The evals let an agent solve realistic tasks with this server's tools and check the outcome by machine. They need no Datawrapper token and use no API quota: [`scripts/eval/server.ts`](../scripts/eval/server.ts) is the real server on a fake Datawrapper API ([`scripts/eval/fake-api.ts`](../scripts/eval/fake-api.ts)). The agent is `claude -p`, so the runs use the Claude account the CLI is signed in to.

```bash
npx tsx scripts/eval/run.ts --dry-run                       # the plan and one claude command, nothing runs
npx tsx scripts/eval/run.ts --tasks 'update-*' --variants full --reps 1   # a small run
npx tsx scripts/eval/run.ts --suite all --models haiku,sonnet             # everything: tasks × variants × models × 3 repetitions
npx tsx scripts/eval/score.ts evals/results/<run> --detail  # score again, with a row per task and the failed checks
```

`run.ts` prints one table per variant: share of passed checks, fully passed runs, tool calls, error calls, input tokens, result characters and turns per run. Input tokens count everything the model read over all turns (fresh, cache-written and cache-read), so a tool list of 155,000 characters shows up as about 68,000 tokens per turn. Three tasks, run once with Haiku and all schemas in context, used about 0.9 million input tokens. A run that did not finish (timeout, error) fails all its checks and is listed below the table; delete its directory and start `run.ts` with the same `--out` to repeat only that run.

- **Tasks** are in [`evals/tasks.json`](../evals/tasks.json) (22, five of them change a seeded chart with `update_chart`) and [`evals/skills-tasks.json`](../evals/skills-tasks.json) (7 that need a recipe from the skills). A task has a prompt, optional `seed` charts and folders, `checks` and a `budget`. Check kinds are `equals`, `contains`, `matches`, `exists`, `count`, `any` and `custom` (named checkers such as `color-is` or `regions-matched`); the paths they read are described at the top of [`scripts/eval/checks.ts`](../scripts/eval/checks.ts). Seed charts come from [`evals/seeds.json`](../evals/seeds.json), which `npx tsx scripts/eval/make-seeds.ts` rebuilds.
- **Variants** are in [`evals/variants.json`](../evals/variants.json): environment variables for the eval server (`DW_TOOL_SCHEMA`, `DW_MCP_INSTRUCTIONS`, `EVAL_SKILLS` for another skills folder) and `toolSearch`. Claude Code defers MCP tools by default and loads their schemas through its ToolSearch tool; `"toolSearch": false` starts claude with `ENABLE_TOOL_SEARCH=false`, which puts every tool schema into the context from the first request. That is the condition in which the size of `tools/list` matters most.
- **Isolation.** claude gets only the eval server (`--strict-mcp-config`), no built-in tools, no settings or skills, and an empty working directory outside the repository, with `CLAUDE_CODE_DISABLE_CLAUDE_MDS` and `CLAUDE_CODE_DISABLE_AUTO_MEMORY` set. Started inside the repository, the agent read this project's `CLAUDE.md` and the user's memory.
- **Limits of the fake API.** It knows two basemaps (`germany-states`, `world-2019`), keeps charts, data, folders and publish state, and answers every PNG export with a 1×1 image, so agents cannot judge a preview. Checks look at chart metadata, never at a rendering.

An agent that has only a shell can use the same fake API through [`scripts/eval-tool.ts`](../scripts/eval-tool.ts).

## Datawrapper notes

[`docs/datawrapper/`](datawrapper/README.md) records what this project learned about Datawrapper itself: bugs, missing or wrong documentation, features a free account cannot test, API gaps, editor/API differences and quirks — one numbered entry each, with how to reproduce it, what the server does about it and whether it was reported. Add or update an entry whenever a change works around Datawrapper behaviour or a live test shows something new; `test/unit/datawrapper-notes.test.ts` checks the format, the ids and that the referenced files still exist. Entries with the status `unconfirmed` are the list for the next batch of live tests.

`npm run river-scan` finds candidates in public charts: each run checks the next ten charts of the Datawrapper River (read-only, no quota) for unknown option keys and chart types, plan-only features, locator-marker fields and differences between the API and the published chart, and records the charts it has seen in [`research/river/`](../research/river/README.md).

## Architecture

```mermaid
flowchart LR
  client["MCP client<br/>Claude · VS Code · Cursor …"] -- "stdio or Streamable HTTP + OAuth" --> server["Datawrapper MCP V2"]
  server -- "REST API v3" --> dw[("Datawrapper")]
  server -- "ui:// resource" --> viewer["Chart viewer<br/>(MCP App)"]
  server -- "skill://" --> skills["8 skills"]
```

The chart viewer is served as `ui://datawrapper/chart-viewer-<hash>.html`, where the hash comes from the built viewer HTML ([`src/app/meta.ts`](../src/app/meta.ts)). Clients may cache `ui://` resources by URI; a changed viewer therefore gets a new URI, and the chart tools link to it through their `_meta`.

The option catalog in `src/catalog/` comes from Datawrapper's own `defaultMetadata` per chart type (`GET /v3/visualizations/{id}`, for plan-only types the embed page of a public chart) plus key usage in public charts ([`scripts/harvest-catalog.ts`](../scripts/harvest-catalog.ts)); styling, validation, `describe_chart_type` and the skill references are all generated from it.

## Claude Desktop extension (MCPB)

`npm run build:mcpb` ([`scripts/build-mcpb.ts`](../scripts/build-mcpb.ts)) puts the npm package as `npm pack` ships it and its production dependencies (from `package-lock.json`) into `build/mcpb/server/`, starts that copy over stdio the way Claude Desktop does (plain `node`, no token) to read its tool list and check the chart viewer, and writes `manifest.json` from `package.json` and `server.json` ([`scripts/mcpb-manifest.ts`](../scripts/mcpb-manifest.ts)). Every environment variable in `server.json` needs a settings field in `USER_CONFIG` there, or the build fails. Optional fields need a default: Claude Desktop passes `${user_config.x}` literally when a field has neither a value nor a default, and inserts defaults without resolving `${HOME}` in them. The [mcpb CLI](https://github.com/modelcontextprotocol/mcpb) runs through `npx` at a fixed version and validates and packs the bundle. CI builds the bundle on every push; a release attaches `datawrapper-mcp.mcpb` and its SHA-256 to the GitHub release. To try a build, open the file in Claude Desktop.

## Releasing

Set the new version in `package.json` (`npm version X.Y.Z --no-git-tag-version`) and in both places in `server.json`, add a `## X.Y.Z — date` section to the [CHANGELOG](../CHANGELOG.md), commit and push, then publish a GitHub release `vX.Y.Z`. That release deploys the hosted server ([`deploy.yml`](../.github/workflows/deploy.yml)) publishes to npm and then to the MCP Registry, and attaches the Claude Desktop extension ([`release.yml`](../.github/workflows/release.yml)) — through GitHub's OIDC identity, without stored tokens. The workflow stops before publishing if the versions or the CHANGELOG do not match. `gh workflow run release.yml` (dry run by default) checks it all without publishing.

## Contributing

Contributions are welcome — see [CONTRIBUTING.md](../CONTRIBUTING.md) for the process, the Developer Certificate of Origin sign-off, tests and coding standards. Security issues go through [SECURITY.md](../SECURITY.md), not public issues.
