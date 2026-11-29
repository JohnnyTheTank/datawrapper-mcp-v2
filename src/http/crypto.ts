/**
 * Stateless OAuth artefacts. Authorization codes, access and refresh tokens are JWE
 * (dir + A256GCM): they carry the user's Datawrapper token encrypted, so the server needs no
 * database and scales horizontally. DCR client ids are signed (HS256) so they cannot be forged.
 */
import { hkdfSync } from "node:crypto";
import { EncryptJWT, jwtDecrypt, jwtVerify, SignJWT } from "jose";

export type TokenKind = "code" | "access" | "refresh" | "authreq";

export interface TokenKeys {
  enc: Uint8Array;
  sig: Uint8Array;
  issuer: string;
}

export function deriveKeys(secret: string, issuer: string): TokenKeys {
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error("OAUTH_SECRET must be at least 32 bytes (generate one with `openssl rand -base64 32`).");
  }
  const ikm = Buffer.from(secret);
  return {
    enc: new Uint8Array(hkdfSync("sha256", ikm, "datawrapper-mcp", "jwe-a256gcm", 32)),
    sig: new Uint8Array(hkdfSync("sha256", ikm, "datawrapper-mcp", "jws-hs256", 32)),
    issuer,
  };
}

export async function seal(
  keys: TokenKeys,
  kind: TokenKind,
  payload: Record<string, unknown>,
  ttlSeconds: number,
): Promise<string> {
  return new EncryptJWT({ ...payload, knd: kind })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuer(keys.issuer)
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`)
    .encrypt(keys.enc);
}

export async function unseal<T extends Record<string, unknown>>(
  keys: TokenKeys,
  kind: TokenKind,
  token: string,
): Promise<T & { exp: number }> {
  const { payload } = await jwtDecrypt(token, keys.enc, { issuer: keys.issuer });
  if (payload.knd !== kind) throw new Error(`expected a ${kind} token`);
  return payload as unknown as T & { exp: number };
}

export async function signClientId(
  keys: TokenKeys,
  meta: { redirect_uris: string[]; client_name?: string },
): Promise<string> {
  return new SignJWT({ ru: meta.redirect_uris, cn: meta.client_name })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(keys.issuer)
    .setIssuedAt()
    .sign(keys.sig);
}

export async function verifyClientId(
  keys: TokenKeys,
  clientId: string,
): Promise<{ redirect_uris: string[]; client_name?: string } | undefined> {
  try {
    const { payload } = await jwtVerify(clientId, keys.sig, { issuer: keys.issuer, algorithms: ["HS256"] });
    return { redirect_uris: (payload.ru as string[]) ?? [], client_name: payload.cn as string | undefined };
  } catch {
    return undefined;
  }
}

/** A JWE compact token has 5 dot-separated parts; Datawrapper API tokens have none. */
export function looksLikeJwe(token: string): boolean {
  return token.split(".").length === 5;
}

export async function sha256(input: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Buffer.from(d).toString("base64url");
}
