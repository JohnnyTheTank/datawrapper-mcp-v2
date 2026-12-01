# Governance

Datawrapper MCP V2 is a single-maintainer open source project under the [MIT license](LICENSE).

## Roles

| Role | Who | Responsibilities |
|---|---|---|
| Maintainer | [JohnnyTheTank](https://github.com/JohnnyTheTank) (repository owner) | Sets the direction ([roadmap](ROADMAP.md)), reviews and merges pull requests, answers issues, handles vulnerability reports ([SECURITY.md](SECURITY.md)), cuts releases (npm, MCP Registry, GitHub), runs the hosted server, keeps dependencies and the option catalog current, enforces the [code of conduct](CODE_OF_CONDUCT.md). |
| Contributor | Anyone | Reports bugs and ideas in [issues](https://github.com/JohnnyTheTank/datawrapper-mcp-v2/issues) and proposes changes as pull requests that follow [CONTRIBUTING.md](CONTRIBUTING.md), including the Developer Certificate of Origin sign-off. |
| Security reporter | Anyone | Reports vulnerabilities privately as described in [SECURITY.md](SECURITY.md) and is credited unless they prefer not to be. |

## How decisions are made

- Day-to-day changes are proposed as pull requests. A pull request is merged by the maintainer once CI passes (lint, type check, build, tests, generated docs up to date) and the change fits the roadmap.
- Larger changes (new tools, changes to the tool schemas, security model or hosted service) start as an issue, so the approach can be discussed before code is written.
- The maintainer makes the final decision and explains it in the issue or pull request. Decisions and their reasons stay public in the issue tracker, the pull requests and the [changelog](CHANGELOG.md).
- Security fixes may be prepared privately and are disclosed after release (see [SECURITY.md](SECURITY.md)).

## Changes to this document

Changes to the governance model are made by pull request and announced in the changelog.
