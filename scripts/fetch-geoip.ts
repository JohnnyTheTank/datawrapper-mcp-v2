/**
 * Downloads the free DB-IP "IP to Country Lite" database (CC BY 4.0, https://db-ip.com) for the
 * anonymous country statistics of the HTTP server. Runs in the Docker build; locally:
 *
 *   npx tsx scripts/fetch-geoip.ts [out=geoip/dbip-country-lite.mmdb]
 *
 * DB-IP publishes one file per month and keeps only the last two, without a machine-readable
 * checksum, so the file cannot be pinned: this tries the current month and then the previous one,
 * and accepts a file only if it parses as a country database and places well-known addresses in
 * the right country. A failed or implausible download only warns: the server then counts every
 * country as unknown (the image still builds).
 */
import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { type CountryResponse, Reader } from "mmdb-lib";

const out = resolve(process.argv[2] ?? "geoip/dbip-country-lite.mmdb");

/** Stable, well-known addresses and their countries (plausibility check of a download). */
const PROBES: [string, string][] = [
  ["8.8.8.8", "US"],
  ["2001:638::1", "DE"],
  ["193.99.144.80", "DE"],
];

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
      // The country database is a few MB; the cap stops a file that unpacks to something else entirely.
      const db = gunzipSync(Buffer.from(await res.arrayBuffer()), { maxOutputLength: 256 * 1024 * 1024 });
      const reader = new Reader<CountryResponse>(db);
      if (!/country/i.test(reader.metadata.databaseType))
        throw new Error(`unexpected database type ${reader.metadata.databaseType}`);
      for (const [ip, country] of PROBES) {
        const got = reader.get(ip)?.country?.iso_code;
        if (got !== country)
          throw new Error(`implausible data: ${ip} → ${got ?? "nothing"}, expected ${country}`);
      }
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
