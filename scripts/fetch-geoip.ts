/**
 * Downloads the free DB-IP "IP to Country Lite" database (CC BY 4.0, https://db-ip.com) for the
 * anonymous country statistics of the HTTP server. Runs in the Docker build; locally:
 *
 *   npx tsx scripts/fetch-geoip.ts [out=geoip/dbip-country-lite.mmdb]
 *
 * DB-IP publishes one file per month, so this tries the current month and then the previous one.
 * A failed download only warns: the server then counts every country as unknown.
 */
import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { Reader } from "mmdb-lib";

const out = resolve(process.argv[2] ?? "geoip/dbip-country-lite.mmdb");

function months(): string[] {
  const now = new Date();
  return [0, 1].map((back) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

async function main() {
  for (const month of months()) {
    const url = `https://download.db-ip.com/free/dbip-country-lite-${month}.mmdb.gz`;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const db = gunzipSync(Buffer.from(await res.arrayBuffer()));
      const reader = new Reader(db);
      if (!/country/i.test(reader.metadata.databaseType))
        throw new Error(`unexpected database type ${reader.metadata.databaseType}`);
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(`${out}.tmp`, db);
      renameSync(`${out}.tmp`, out);
      console.log(`[geoip] ${reader.metadata.databaseType} ${month} → ${out} (${db.length} bytes)`);
      return;
    } catch (e) {
      console.warn(`[geoip] ${url}: ${(e as Error).message}`);
    }
  }
  console.warn("[geoip] no database downloaded; country statistics will be unknown.");
}

await main();
