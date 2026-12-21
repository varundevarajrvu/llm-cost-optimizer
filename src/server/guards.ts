import { createHash } from "node:crypto";
import type { Store } from "./store";

/**
 * Abuse protection shared by every write endpoint: per-IP rate limits, and a hard daily cap
 * on what the AI intake may spend.
 */

export interface Limit {
  name: string;
  max: number;
  windowSeconds: number;
}

export const LIMITS = {
  intakePerMinute: { name: "intake-min", max: 5, windowSeconds: 60 },
  intakePerDay: { name: "intake-day", max: 30, windowSeconds: 86_400 },
  leadPerHour: { name: "lead-hour", max: 5, windowSeconds: 3_600 },
  alertPerHour: { name: "alert-hour", max: 5, windowSeconds: 3_600 },
  reportPerHour: { name: "report-hour", max: 30, windowSeconds: 3_600 },
} satisfies Record<string, Limit>;

/** First hop of x-forwarded-for (Vercel sets it), else x-real-ip. */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return headers.get("x-real-ip")?.trim() || "unknown";
}

/** We only ever store a hash of the IP. */
export function ipKey(ip: string): string {
  const salt = process.env.RATE_LIMIT_SALT ?? "tokenfloor";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

/** True if the request is within every limit. Each call counts as a hit. */
export async function withinLimits(store: Store, ip: string, limits: Limit[]): Promise<boolean> {
  const key = ipKey(ip);
  for (const limit of limits) {
    const count = await store.hit(`${limit.name}:${key}`, limit.windowSeconds);
    if (count > limit.max) return false;
  }
  return true;
}

export function utcDay(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function dailyCapMicros(): number {
  const usd = Number(process.env.LLM_DAILY_SPEND_CAP_USD ?? "2");
  return Math.round((Number.isFinite(usd) && usd >= 0 ? usd : 2) * 1_000_000);
}

/** The AI intake is off once today's estimated spend reaches the cap. */
export async function spendCapReached(store: Store, now: Date = new Date()): Promise<boolean> {
  return (await store.getLlmSpend(utcDay(now))) >= dailyCapMicros();
}
