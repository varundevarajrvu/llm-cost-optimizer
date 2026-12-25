import { parseCsv } from "./import-usage";

/**
 * How many requests an exact-match response cache could have answered. Text is compared after
 * light normalisation, and only within the same model, prompt version and customer, because a
 * cached answer must never cross any of those.
 */

export interface CacheRequest {
  text: string;
  /** Everything else that must match: model, prompt version, tenant. */
  scope: string;
}

export interface NormaliseRules {
  ignoreCase: boolean;
  ignorePunctuation: boolean;
}

export const MAX_CACHE_ROWS = 50_000;

export function normaliseQuestion(text: string, rules: NormaliseRules): string {
  let out = text.normalize("NFKC").trim().replace(/\s+/g, " ");
  if (rules.ignoreCase) out = out.toLowerCase();
  if (rules.ignorePunctuation) out = out.replace(/[?!.,;:]+(?=\s|$)/g, "");
  return out;
}

const TEXT = /^(text|question|prompt|input|query|message)$/i;
const SCOPE = /^(model|version|prompt_?version|tenant|tenant_?id|customer|customer_?id|user_?id)$/i;

/** One request per line, or a CSV with a question column and optional scope columns. */
export function readRequests(raw: string): CacheRequest[] {
  const body = raw.replace(/^\uFEFF/, "").trim();
  if (!body) return [];
  const rows = parseCsv(body);
  const head = rows[0].map((h) => h.trim());
  const col = head.findIndex((h) => TEXT.test(h));
  if (col >= 0 && rows.length > 1) {
    const scopes = head.flatMap((h, i) => (SCOPE.test(h) ? [i] : []));
    return rows
      .slice(1, MAX_CACHE_ROWS + 1)
      .filter((r) => r[col]?.trim())
      .map((r) => ({ text: r[col], scope: JSON.stringify(scopes.map((i) => r[i] ?? "")) }));
  }
  return body
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .slice(0, MAX_CACHE_ROWS)
    .map((text) => ({ text, scope: "" }));
}

export interface ExactCacheResult {
  total: number;
  hits: number;
  hitPct: number;
  /** Most repeated requests, busiest first. */
  top: { text: string; count: number }[];
}

export function exactCache(requests: CacheRequest[], rules: NormaliseRules): ExactCacheResult {
  const groups = new Map<string, { text: string; count: number }>();
  for (const r of requests) {
    const key = `${r.scope}\u0000${normaliseQuestion(r.text, rules)}`;
    const g = groups.get(key);
    if (g) g.count += 1;
    else groups.set(key, { text: r.text.trim(), count: 1 });
  }
  const hits = requests.length - groups.size;
  return {
    total: requests.length,
    hits,
    hitPct: requests.length ? (hits / requests.length) * 100 : 0,
    top: [...groups.values()]
      .filter((g) => g.count > 1)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5),
  };
}
