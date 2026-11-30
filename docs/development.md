# Development

Working on the server itself. To use it, start with the [README](../README.md).

## Setup and commands

Node.js 22+.

```bash
npm install
npm run dev                 # stdio server from source
npm test                    # unit + in-process integration tests
npm run e2e                 # live tests against Datawrapper (reads .env, cleans up after itself)
npm run lint && npm run typecheck
npm run build               # MCP App (single HTML file) + server
npx tsx scripts/gen-readme-tools.ts       # refresh the README tools section (CI fails if stale)
npx tsx scripts/gen-readme-gallery.ts     # re-render the README gallery (uses API quota)
npx vite --config app/harness/vite.config.ts   # chart-viewer dev harness (http://localhost:5199)
```

## Chart-viewer harness

The harness replays a sample result by default. Open `http://localhost:5199/?live=<chart_id>` to drive the viewer against your local server and a real chart: every button calls the real tools (Publish really publishes), and the token from `.env` stays in the Vite process. `?n=2` mounts two viewers (supersession), `?theme=dark` starts dark, `?fs=0` hides the fullscreen control.

## Architecture

```mermaid
flowchart LR
  client["MCP client<br/>Claude · VS Code · Cursor …"] -- "stdio or Streamable HTTP + OAuth" --> server["Datawrapper MCP V2"]
  server -- "REST API v3" --> dw[("Datawrapper")]
  server -- "ui:// resource" --> viewer["Chart viewer<br/>(MCP App)"]
  server -- "skill://" --> skills["8 skills"]
```

The option catalog in `src/catalog/` comes from Datawrapper's own `defaultMetadata` per chart type plus key usage in public charts ([`scripts/harvest-catalog.ts`](../scripts/harvest-catalog.ts)); styling, validation, `describe_chart_type` and the skill references are all generated from it.

## Releasing

Set the new version in `package.json` (`npm version X.Y.Z --no-git-tag-version`) and in both places in `server.json`, add a `## X.Y.Z — date` section to the [CHANGELOG](../CHANGELOG.md), commit and push, then publish a GitHub release `vX.Y.Z`. That release deploys the hosted server ([`deploy.yml`](../.github/workflows/deploy.yml)) and publishes to npm and then to the MCP Registry ([`release.yml`](../.github/workflows/release.yml)) — through GitHub's OIDC identity, without stored tokens. The workflow stops before publishing if the versions or the CHANGELOG do not match. `gh workflow run release.yml` (dry run by default) checks it all without publishing.

## Contributing

Contributions are welcome — please run `npm run lint && npm test` before opening a pull request. Security issues go through [SECURITY.md](../SECURITY.md), not public issues.
