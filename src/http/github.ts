/** Star count of the GitHub repository for the landing page, cached and refreshed in the background. */

export const REPO = "JohnnyTheTank/datawrapper-mcp-v2";
export const REPO_URL = `https://github.com/${REPO}`;

export interface GitHubStarsOptions {
  fetch?: typeof fetch;
  /** How long a count stays fresh (default 1 h). */
  ttlMs?: number;
  timeoutMs?: number;
  now?: () => number;
}

export class GitHubStars {
  private count: number | undefined;
  private fetchedAt = 0;
  private pending: Promise<void> | undefined;
  private readonly fetchFn: typeof fetch;
  private readonly ttlMs: number;
  private readonly timeoutMs: number;
  private readonly now: () => number;

  constructor(opts: GitHubStarsOptions = {}) {
    this.fetchFn = opts.fetch ?? fetch;
    this.ttlMs = opts.ttlMs ?? 3_600_000;
    this.timeoutMs = opts.timeoutMs ?? 3_000;
    this.now = opts.now ?? Date.now;
  }

  /** The last known count (undefined until the first successful fetch); starts a refresh when stale. */
  get(): number | undefined {
    if (this.now() - this.fetchedAt > this.ttlMs) void this.refresh();
    return this.count;
  }

  /** Fetches the count once; concurrent callers share the request. Failures keep the old value. */
  refresh(): Promise<void> {
    this.pending ??= (async () => {
      try {
        const res = await this.fetchFn(`https://api.github.com/repos/${REPO}`, {
          headers: { accept: "application/vnd.github+json", "user-agent": "datawrapper-mcp-landing" },
          signal: AbortSignal.timeout(this.timeoutMs),
        });
        if (!res.ok) throw new Error(`GitHub API ${res.status}`);
        const body = (await res.json()) as { stargazers_count?: unknown };
        if (typeof body.stargazers_count === "number") this.count = body.stargazers_count;
      } catch {
        // Keep the previous count; try again after the next TTL.
      } finally {
        this.fetchedAt = this.now();
        this.pending = undefined;
      }
    })();
    return this.pending;
  }
}

/** 987 → "987", 1234 → "1.2k", 12500 → "13k". */
export function formatCount(n: number): string {
  if (n < 1000) return String(n);
  const k = n / 1000;
  return `${k < 10 ? k.toFixed(1).replace(/\.0$/, "") : Math.round(k)}k`;
}
