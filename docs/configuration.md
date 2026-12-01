# Configuration

Settings for [running the server locally](../README.md#-run-locally) and for [self-hosting](../README.md#-self-host-a-remote-server) it. The hosted server at `https://datawrapper-mcp.alpacatools.org/mcp` uses the defaults.

- [Environment variables](#environment-variables)
- [Remote server](#remote-server)
- [Rotating `OAUTH_SECRET`](#rotating-oauth_secret)
- [Usage statistics](#usage-statistics)

## Environment variables

| Variable                 | Default                | Description                                                                                 |
| ------------------------ | ---------------------- | ------------------------------------------------------------------------------------------- |
| `DATAWRAPPER_API_KEY`    | —                      | Datawrapper API token (stdio and `MCP_AUTH=none`)                                           |
| `DW_MCP_INSTRUCTIONS`    | —                      | House style added to the server instructions, e.g. *“Always use theme X, byline Data Team”* |
| `DW_PREVIEW`             | `auto`                 | PNG preview after create/update/publish: `auto` (= `always`) or `never`                     |
| `DW_REQUIRE_ELICITATION` | `false`                | `true` = publish/unpublish/delete, comments, bulk copies (> 5 charts) and external data URLs only through the client's confirmation dialog |
| `DW_EXPORT_DIR`          | `./exports`            | Where `export_chart(save_to)` writes files (stdio only); a leading `~` is the home folder. The Claude Desktop extension uses `~/Downloads/Datawrapper` |
| `DW_REQUEST_TIMEOUT_MS`  | `30000`                | Timeout per Datawrapper API request (synchronous exports: three times as long)              |
| `DW_TOOL_SCHEMA`         | `compact`              | What the tool list shows for `update_chart`: `compact` names the fields of `style`, `map` and `annotations` with their values and points to `create_chart`; `full` repeats their nested schemas (about 35,000 characters more in every client's context). Arguments are validated the same way in both |
| `PUBLIC_URL`             | `http://HOST:PORT`     | Public base URL of the HTTP server (OAuth issuer and resource)                              |
| `OAUTH_SECRET`           | ephemeral on localhost | ≥ 32-byte secret for token encryption; keep it stable across restarts and instances         |
| `OAUTH_SECRET_PREVIOUS`  | —                      | Earlier secrets, comma-separated: their tokens stay valid during a [rotation](#rotating-oauth_secret) |
| `SHUTDOWN_TIMEOUT_SECONDS` | `25`                 | On `SIGTERM`/`SIGINT`, how long running requests may take before the server exits           |
| `HOST` / `PORT`          | `127.0.0.1` / `3000`   | Bind address (`0.0.0.0` in Docker)                                                          |
| `TRUST_PROXY_HOPS`       | `0`                    | Number of reverse proxies in front of the server (for client-IP rate limits)                |
| `TRUST_CLIENT_IP_HEADER` | —                      | Header the platform sets to the client's address on every request (Fly: `Fly-Client-IP`)    |
| `RATE_LIMIT_PER_MINUTE`  | `240`                  | Requests per minute per user on `/mcp`                                                      |
| `ALLOW_RAW_TOKENS`       | `false`                | Accept a Datawrapper token directly as `Bearer` — private deployments only                  |
| `MCP_AUTH`               | —                      | Set to `none` for local single-user HTTP without OAuth (loopback only, uses `DATAWRAPPER_API_KEY`) |
| `ALLOWED_HOSTS`          | —                      | Extra `Host` header names (reverse proxies); loopback names are served only by a local server |
| `IMPRINT_URL`            | —                      | Operator's imprint / legal notice, linked from every page (HTTP)                            |
| `PRIVACY_URL`            | built-in `/privacy`    | Your own privacy policy; `/privacy` then redirects there (recommended when self-hosting, HTTP) |
| `STATS_TOKEN`            | —                      | Enables `GET /stats` (usage counts per day and month) with this `Bearer` token (HTTP)       |
| `STATS_DIR`              | —                      | Directory (a mounted volume) that keeps the usage counts across restarts (HTTP)             |
| `STATS_SECRET`           | from `OAUTH_SECRET`    | Key for the user hashes of the usage counts and for the handover between processes (HTTP)   |
| `STATS_ADMIN_USERS`      | —                      | Comma-separated Datawrapper user ids counted as admins: reported with and without them (HTTP) |
| `STATS_EXCLUDE_USERS`    | —                      | Comma-separated Datawrapper user ids left out of the usage counts, e.g. your own (HTTP)     |
| `STATS_MIN_COUNTRY_USERS`| `5`                    | Countries with fewer users per day are reported as `other` (HTTP)                           |
| `GEOIP_DB`               | `geoip/dbip-country-lite.mmdb` | DB-IP country database (`npx tsx scripts/fetch-geoip.ts`; the Docker image includes it) |

## Remote server

Users connect through OAuth: the consent page asks for their own Datawrapper token, which is kept only inside encrypted, stateless access tokens — it never reaches the model and no database is needed.

<table>
<tr><th>OAuth (recommended)</th><th>Local single user</th></tr>
<tr>
<td>

```json
{ "type": "http", "url": "https://dw-mcp.example.com/mcp" }
```

</td>
<td>

```bash
MCP_AUTH=none HOST=127.0.0.1 \
DATAWRAPPER_API_KEY=your-token \
npx -y datawrapper-mcp --http
```

</td>
</tr>
</table>

**Endpoints:** `/mcp`, `/.well-known/oauth-protected-resource/mcp`, `/.well-known/oauth-authorization-server`, `/authorize`, `/token`, `/register`, `/server-card`, `/privacy`, `/healthz`.

**Fly.io:** [`fly.toml`](../fly.toml) is a ready config (one always-on machine, blue-green deploys without downtime; `fly deploy --ha=false`).

**Shutdown:** on `SIGTERM` the server stops taking connections and lets running requests finish for up to 25 s (`SHUTDOWN_TIMEOUT_SECONDS`) before it exits.

## Rotating `OAUTH_SECRET`

Every token and registered client id is sealed with `OAUTH_SECRET`. To replace it without signing anyone out, move the old value to `OAUTH_SECRET_PREVIOUS` (comma-separated, newest first) and set a new `OAUTH_SECRET`:

```bash
fly secrets set OAUTH_SECRET_PREVIOUS="$OLD_SECRET" OAUTH_SECRET="$(openssl rand -base64 32)"
```

New tokens use the new secret at once; connected clients get them with their next refresh (within an hour). Keep the old value for 90 days (the refresh-token lifetime), then remove it. Clients that registered dynamically under the old secret must register again after that; clients with metadata documents (claude.ai, VS Code) are not affected. If the old secret leaked, skip the waiting period: set only the new `OAUTH_SECRET`, and everyone signs in again.

## Usage statistics

HTTP server only.

**What is counted.** Per UTC day: requests, tool calls (per tool), distinct users, and distinct users per MCP client and per country; requests and tool calls (per tool) also per MCP client (`byClient`, counted since 2.8); and per month: distinct users. No IP addresses and no user ids are stored. To count each user once, also across restarts and deploys, the server keeps a keyed hash (HMAC-SHA256) of the user id: one per day and a separate one per month. Hashes of different days and months cannot be linked, and without the key (`STATS_SECRET`, by default derived from `OAUTH_SECRET`) a hash cannot be turned back into a user id. Two days after a day or month has ended the hashes are deleted and only the counts remain. The country comes from the browser IP at sign-in (offline lookup, [IP Geolocation by DB-IP](https://db-ip.com)) and travels only inside the encrypted tokens — claude.ai and ChatGPT call the server from their own data centers, so the request IP would not say where users are. `STATS_ADMIN_USERS` marks your own accounts: every count is reported for everyone and again as `excludingAdmins`; `STATS_EXCLUDE_USERS` leaves accounts out entirely.

**Where the counts live.** By default in memory. When the server shuts down (`SIGTERM`), it sends its counts to `POST /stats/handover` on its own public URL, which the platform routes to the process that replaces it; that process reports them as its own from then on. A blue-green or rolling deploy therefore loses nothing and counts nobody twice. The handover needs `OAUTH_SECRET` or `STATS_SECRET` (the bearer token is derived from it) and a successor that is already serving: a crash, or a restart of the only machine, starts from zero. With `STATS_DIR` the counts are files in a directory (a mounted volume) that all processes share, and a restart of a single machine keeps them too; a pre-2.5 `STATS_FILE` keeps working, its counts are taken over into `<STATS_FILE>.d`.

**Reading them.** A summary line is logged at the end of each day; `curl -H "Authorization: Bearer $STATS_TOKEN" https://…/stats?days=30` returns the counts as JSON (`days`, `months`; `includes` lists the earlier processes whose counts are part of the report). The public instance has them copied hourly and before every deploy by [`.github/workflows/stats.yml`](../.github/workflows/stats.yml) into an encrypted file on the `stats` branch, which keeps the history and is the source of the dashboard (`node scripts/collect-stats.ts show` with `STATS_ENC_KEY` decrypts it; requires Node 23.6+). After a crash the file still has what was collected before it; users active before and after the crash are then counted twice. `npm run stats` opens the local dashboard with a date range filter, an MCP client filter and an "Exclude admins" switch (countries and monthly users are not split by client, and days counted before 2.8 have no requests or tool calls per client; key from `.env`; its “Fetch latest” button runs the workflow through the logged-in `gh` CLI). `node scripts/collect-stats.ts prune --before YYYY-MM-DD --file stats.json.enc` deletes the earlier days (and the months before that date's month) and keeps the date in the file, so later collections do not bring them back; commit the file to the `stats` branch. Older versions stay in the branch's git history.
