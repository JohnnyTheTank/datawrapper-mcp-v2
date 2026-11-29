# datawrapper-mcp

The most capable [Model Context Protocol](https://modelcontextprotocol.io) server for [Datawrapper](https://www.datawrapper.de): let Claude, ChatGPT, VS Code, Cursor and any MCP client create, style, preview and publish **charts, maps and tables** — built on the MCP **2026-07-28** spec (TypeScript SDK v2) with **Skills over MCP**, an interactive **MCP App** chart viewer and **OAuth 2.1** for remote use.

> Community project, not affiliated with Datawrapper GmbH.

## Why this one

| | this server | other Datawrapper MCPs |
|---|---|---|
| Chart types | **all 25** (bars, columns, lines, area, pies, donuts, election donut, dot/range/arrow plots, scatter, tables, choropleth, symbol & locator maps) | 8–13 |
| Option knowledge | Datawrapper's own `defaultMetadata` per type + key usage from ~3,000 public charts | hand-written subsets |
| Maps | basemap search across 4,700+ maps in any language, automatic region matching & spelling correction, locator maps with markers | Berlin only / none |
| Styling | one semantic `style` field mapped to the right option per type (`sort`, `highlight`, `y_range`, `number_format`, `color_scale`…) | raw JSON |
| Annotations | text, shaded ranges and reference lines with automatic placement; appended safely despite Datawrapper's array-replacing PATCH | — |
| Safety | validates before any API call (no wasted quota), dry-run diffs, publish/delete need real user confirmation (elicitation), trash + restore | prompt-only |
| Agent UX | PNG preview after every change, cached per version; quota-aware messages | partial |
| Protocol | SDK v2 / spec 2026-07-28 + legacy clients, structured content, tool annotations, completions, resources, prompts | SDK v1 |
| Skills over MCP | 8 skills (SEP-2640) + 25 generated chart references, also via `get_guide` | — |
| MCP App | interactive chart viewer: live embed, mobile/dark preview, publish, export | static image |
| Remote | Streamable HTTP + OAuth 2.1 (PKCE, CIMD, DCR, RFC 8707/9207) — the Datawrapper token never reaches the model | token in tool args |

## Quick start (local, stdio)

1. Create a Datawrapper API token at <https://app.datawrapper.de/account/api-tokens> with the scopes `chart:read chart:write folder:read folder:write auth:read auth:write` (+ `team:read` for team folders).
2. Add the server to your client.

**Claude Code**

```bash
claude mcp add datawrapper --env DATAWRAPPER_API_KEY=your-token -- npx -y datawrapper-mcp
```

**Claude Desktop / Cursor / VS Code** (`mcpServers` config)

```json
{
  "mcpServers": {
    "datawrapper": {
      "command": "npx",
      "args": ["-y", "datawrapper-mcp"],
      "env": { "DATAWRAPPER_API_KEY": "your-token" }
    }
  }
}
```

Then ask: *“Make a line chart of German and French unemployment since 2019 from this CSV, highlight Germany and mark the first lockdown.”*

## Tools

| Tool | What it does |
|---|---|
| `whoami` | Account, workspaces, teams, token scopes, quota info |
| `analyze_data` | Profiles data and recommends chart types with column mapping (local, free) |
| `describe_chart_type` | All types, or one type's data shape, column roles and options (with defaults and valid values) |
| `find_basemap` | Searches 4,700+ basemaps (“Landkreise Bayern”, “US counties 2020”) |
| `match_regions` | Checks region names/codes against a basemap, picks the key, suggests fixes |
| `list_marker_icons` | Icons for locator-map markers |
| `create_chart` | Creates a chart/map/table in one call: data, texts, style, annotations, preview |
| `update_chart` | Partial updates, data replacement, type change, `unset`, `dry_run` diff |
| `preview_chart` | PNG preview (desktop/mobile, light/dark), cached per version |
| `get_chart` / `search_charts` | Inspect and find charts (metadata, data, embed codes) |
| `copy_chart`, `move_charts`, `create_folder`, `list_folders`, `list_themes` | Organisation |
| `open_in_editor` | One-time login link into the Datawrapper editor for manual fine-tuning |
| `publish_chart` / `unpublish_chart` | With user confirmation; returns URL and responsive embed code |
| `export_chart` | PNG, SVG, PDF (CMYK, mm, transparent, dark, other theme) |
| `delete_chart` / `restore_charts` | Trash by default (30 days), permanent only on request |
| `get_guide` | The skills' content for clients without the skills extension |

Resources: `datawrapper://chart-types`, `datawrapper://chart-types/{type}/schema`, `datawrapper://charts/{id}`, `datawrapper://charts/{id}/data`. Prompts: `chart_from_data`, `map_from_data`, `review_chart`.

## Skills (Skills over MCP, SEP-2640)

Served under `skill://datawrapper/…` with SHA-256 digests (verified with the MCP Inspector):
`choosing-a-chart`, `building-charts` (+ references for all 25 types), `annotations-and-highlights`, `choropleth-and-symbol-maps`, `locator-maps`, `tables`, `tooltips-and-number-formats`, `accessibility-and-publishing`.

## Interactive chart viewer (MCP App)

In hosts that support MCP Apps (Claude, ChatGPT, VS Code, Goose…) chart tools render an inline viewer: draft preview or live embed, desktop/mobile and light/dark toggles, open in editor, PNG export and publish (with confirmation). Other clients get text + PNG.

## Remote server (OAuth)

```bash
docker build -t datawrapper-mcp .
docker run -p 3000:3000 -e PUBLIC_URL=https://dw-mcp.example.com -e OAUTH_SECRET="$(openssl rand -base64 32)" datawrapper-mcp
```

Add `https://dw-mcp.example.com/mcp` as a custom connector. Users connect once: the consent page asks for their Datawrapper API token, which is stored only inside encrypted, stateless access/refresh tokens (no database). Revoking the token in Datawrapper disconnects them.

| Variable | Default | Purpose |
|---|---|---|
| `PUBLIC_URL` | `http://HOST:PORT` | Public base URL (issuer, resource) |
| `OAUTH_SECRET` | ephemeral on localhost | 32+ byte secret for token encryption — keep stable across restarts and instances |
| `PORT`, `HOST` | `3000`, `127.0.0.1` | Bind address (`0.0.0.0` in Docker) |
| `ALLOW_RAW_TOKENS` | `true` | Also accept a Datawrapper token directly as `Authorization: Bearer` |
| `ALLOWED_HOSTS` | — | Extra Host header names (reverse proxies) |
| `RATE_LIMIT_PER_MINUTE` | `240` | Per-token request limit |
| `MCP_AUTH=none` | — | Local single-user mode without auth (loopback only; uses `DATAWRAPPER_API_KEY`) |

Endpoints: `/mcp`, `/.well-known/oauth-protected-resource/mcp`, `/.well-known/oauth-authorization-server`, `/authorize`, `/token`, `/register`, `/server-card`, `/healthz`.

## Configuration (all modes)

| Variable | Purpose |
|---|---|
| `DATAWRAPPER_API_KEY` | Token for stdio / single-user mode |
| `DW_MCP_INSTRUCTIONS` | House style appended to the server instructions (“Always use theme X, byline Y”) |
| `DW_PREVIEW` | `auto` (default: preview after create/update), `always`, `never` |
| `DW_EXPORT_DIR` | stdio only: where `export_chart(save_to)` writes files |
| `DW_REQUIRE_ELICITATION` | `true` = publish/unpublish/delete only via the client's confirmation dialog (no `user_confirmed` fallback) — recommended for shared deployments |

**Quota:** since October 2026 the Datawrapper API is free for 500 creates, 1,000 publishes and 3,000 exports (previews count) per workspace and month. The server validates before calling the API, caches previews and tells the agent what each call costs.

## Security notes

- The Datawrapper token never appears in tool schemas, results or logs; remotely it lives only inside AES-256-GCM-encrypted JWEs.
- Consequential actions (publish, unpublish, delete) use MCP elicitation when the client supports it; otherwise the model must pass `user_confirmed` after asking — set `DW_REQUIRE_ELICITATION=true` to forbid that fallback.
- OAuth: PKCE S256 only, single-use codes (per instance), audience-bound access tokens (1 h), refresh tokens (90 days) re-validated against Datawrapper on every refresh, per-IP limits on `/authorize` `/token` `/register`, Host/Origin validation (DNS rebinding), strict CSP on the consent page.
- Known limits of the stateless design: refresh-token reuse is not detected and single-use codes are tracked per instance; revoke access by deleting the Datawrapper token.

## Development

```bash
npm install
npm run dev            # stdio from source
npm run dev:http       # HTTP from source
npm test               # unit + in-process integration tests
npm run e2e            # live tests against Datawrapper (needs .env; ~6 creates, cleans up)
npm run build          # app (Vite single file) + server (tsup)
npx tsx scripts/harvest-catalog.ts 3000   # refresh option catalog from public charts
npx tsx scripts/gen-skill-references.ts   # regenerate skill references
npx vite --config app/harness/vite.config.ts   # MCP App dev harness
```

Architecture: `src/dw` API client · `src/catalog` chart types, options, style mapping, annotations · `src/data` parsing & recommendations · `src/maps` basemaps, region matching, markers · `src/charts` create/update orchestration · `src/tools` MCP tools · `src/http` Streamable HTTP + OAuth · `app/` MCP App · `skills/` SEP-2640 skills.

## License

MIT
