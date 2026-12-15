# Contributing

Contributions are welcome: bug reports, ideas and pull requests. By taking part you agree to the
[code of conduct](CODE_OF_CONDUCT.md). How decisions are made is described in [GOVERNANCE.md](GOVERNANCE.md).

## Reporting bugs and ideas

Open an [issue](https://github.com/JohnnyTheTank/datawrapper-mcp-v2/issues) with what you did, what
you expected and what happened (client, tool call and chart type help). **Security issues** go
through [SECURITY.md](SECURITY.md), not public issues.

## Pull requests

1. For larger changes (new tools, schema or security changes), open an issue first.
2. Set up the project as described in [docs/development.md](docs/development.md) (Node.js 22.12+, `npm install`).
3. Make the change with tests (see below) and run `npm run lint && npm run typecheck && npm test`.
4. Sign off every commit (see below) and open a pull request against `main`.
5. CI must pass: lint, type check, build, tests, and the generated README tool list and skill references must be up to date.

## Developer Certificate of Origin

Every commit must be signed off under the [Developer Certificate of Origin 1.1](https://developercertificate.org/):
by adding the line below you certify that you wrote the change or otherwise have the right to submit
it under the project's MIT license.

```text
Signed-off-by: Your Name <you@example.com>
```

`git commit -s` adds it with the name and email from your Git configuration.

## Tests

- New functionality and every bug fix come with automated tests in the same pull request. A bug fix
  includes a test that fails without the fix.
- Unit and in-process integration tests live in `test/` and run against a fake Datawrapper API
  (`test/helpers.ts`), so they need no token and use no API quota. `npm run coverage` (run by CI)
  fails when coverage drops below the thresholds in `vitest.config.ts` (85% statements, 80% branches).
- Changes to what charts look like are also checked visually with a rendered preview: the API
  accepting a payload does not mean the chart looks right.

## Coding standards

- TypeScript in strict mode (`tsconfig.json`), ES modules, Node.js 22.12+, Zod 4 (`import * as z from "zod/v4"`).
- Formatting and lint rules come from [Biome](https://biomejs.dev/) ([`biome.json`](biome.json));
  `npm run lint` enforces them in CI, and `npx biome check --write .` fixes most findings.
- Project rules for tools, schemas, the option catalog and the hosted pages are collected in
  [CLAUDE.md](CLAUDE.md) (written for coding agents, binding for everyone): for example, every tool
  description starts with "Datawrapper:", every tool has all four annotations and returns errors
  with a fix hint, and input is validated before any Datawrapper API call.
- Never log or return a Datawrapper token.
- Documentation is part of the change: update the README, `docs/` and the CHANGELOG where behavior changes,
  and regenerate generated sections (`npx tsx scripts/gen-readme-tools.ts`, `npx tsx scripts/gen-skill-references.ts`).
- Found or worked around something Datawrapper itself does (a bug, wrong or missing docs, a plan limit,
  an API gap, an editor/API difference)? Add or update its entry in [docs/datawrapper/](docs/datawrapper/README.md)
  in the same change.
