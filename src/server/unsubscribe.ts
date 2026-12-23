import { createHmac, timingSafeEqual } from "node:crypto";
import { siteUrl } from "@/lib/brand";

/**
 * Signed one-click unsubscribe links for price-drop alerts. The token is an HMAC of the email,
 * so a link only works for the address it was sent to and can't be forged or guessed.
 * The key reuses RATE_LIMIT_SALT (already a server-only secret) unless UNSUBSCRIBE_SECRET is set.
 */
function secret(): string | null {
  return process.env.UNSUBSCRIBE_SECRET || process.env.RATE_LIMIT_SALT || null;
}

export function unsubscribeToken(email: string): string | null {
  const key = secret();
  if (!key) return null;
  return createHmac("sha256", key).update(`unsubscribe:${email}`).digest("base64url");
}

export function verifyUnsubscribe(email: string, token: string): boolean {
  const expected = unsubscribeToken(email);
  if (!expected) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** The address travels base64url-encoded, so it isn't readable at a glance in logs or history. */
export function unsubscribeUrl(email: string): string | null {
  const token = unsubscribeToken(email);
  if (!token) return null;
  const e = Buffer.from(email).toString("base64url");
  return `${siteUrl()}/api/unsubscribe?e=${e}&t=${token}`;
}

export function decodeUnsubscribeEmail(e: string): string | null {
  try {
    const email = Buffer.from(e, "base64url").toString("utf8");
    return /^[^\s@]+@[^\s@]+$/.test(email) ? email : null;
  } catch {
    return null;
  }
}
