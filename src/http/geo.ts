/**
 * Offline IP → country lookup (DB-IP "IP to Country Lite", CC BY 4.0, https://db-ip.com).
 *
 * The database is a local file, fetched at image build time by scripts/fetch-geoip.ts; no IP
 * address leaves the server. Without the file every lookup returns undefined.
 */
import { readFileSync } from "node:fs";
import { type CountryResponse, Reader } from "mmdb-lib";

export type CountryLookup = (ip: string) => string | undefined;

/** Loads the database; returns undefined (and logs once) when the file is missing or unreadable. */
export function loadCountryLookup(path: string): CountryLookup | undefined {
  let reader: Reader<CountryResponse>;
  try {
    reader = new Reader<CountryResponse>(readFileSync(path));
  } catch (e) {
    console.error(
      `[geo] no country database at ${path} (${(e as NodeJS.ErrnoException).code ?? (e as Error).message}); countries are counted as unknown.`,
    );
    return undefined;
  }
  return (ip: string) => {
    try {
      const r = reader.get(ip);
      const code = r?.country?.iso_code ?? r?.registered_country?.iso_code;
      return code && /^[A-Z]{2}$/.test(code) ? code : undefined;
    } catch {
      return undefined; // not an IP address
    }
  };
}
