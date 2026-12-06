import crypto from "node:crypto";

export const SESSION_COOKIE_NAME = "acessogym_session";
const DEFAULT_SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 dias

export interface SessionPayload {
  sub: string;
  gid: string | null;
  role: "superadmin" | "dono" | "recepcionista";
  iat?: number;
  exp?: number;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;

  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const expectedBuf = Buffer.from(expectedHex, "hex");
    const derivedBuf = crypto.scryptSync(password, salt, expectedBuf.length);
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

export function signSessionToken(
  payload: Omit<SessionPayload, "iat" | "exp">,
  secret: string,
  ttlSeconds = DEFAULT_SESSION_TTL_SEC,
): string {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: SessionPayload = {
    ...payload,
    iat: now,
    exp: now + ttlSeconds,
  };
  const payloadB64 = Buffer.from(JSON.stringify(fullPayload), "utf8").toString("base64url");
  const sigB64 = crypto.createHmac("sha256", secret).update(payloadB64).digest("base64url");
  return `${payloadB64}.${sigB64}`;
}

export function verifySessionToken(
  token: string,
  secret: string,
  nowSec = Math.floor(Date.now() / 1000),
): SessionPayload | null {
  if (!token || !secret) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSigB64 = crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");
  const expectedBuf = Buffer.from(expectedSigB64, "utf8");
  const actualBuf = Buffer.from(sigB64, "utf8");

  if (actualBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(actualBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as SessionPayload;
    if (!decoded.sub || !decoded.role || typeof decoded.exp !== "number") return null;
    if (decoded.exp <= nowSec) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    result[key] = decodeURIComponent(val);
  }
  return result;
}

export function createSessionCookie(token: string, isProd: boolean): string {
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${DEFAULT_SESSION_TTL_SEC}`,
  ];
  if (isProd) attrs.push("Secure");
  return attrs.join("; ");
}

export function clearSessionCookie(isProd: boolean): string {
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
  ];
  if (isProd) attrs.push("Secure");
  return attrs.join("; ");
}

export function validateDataUrl(
  raw: string | null | undefined,
  allowedMimes: readonly string[],
  maxBytes: number,
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const match = /^data:([a-z0-9.+\/-]+);base64,([A-Za-z0-9+/=]+)$/i.exec(trimmed);
  if (!match) {
    throw new Error("Formato de ficheiro inválido.");
  }

  const mime = match[1].toLowerCase();
  if (!allowedMimes.includes(mime)) {
    throw new Error(`Tipo de ficheiro não permitido (${mime}).`);
  }

  const b64 = match[2];
  const padding = b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0;
  const estimatedBytes = Math.floor((b64.length * 3) / 4) - padding;
  if (estimatedBytes > maxBytes) {
    throw new Error(`Ficheiro demasiado grande (máximo ${Math.round(maxBytes / 1024)} KB).`);
  }

  return trimmed;
}
