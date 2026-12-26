import { MODELS } from "@/data/pricing";
import { defaultLine, type DraftLine } from "./workload-draft";

/**
 * Turn a Langfuse, Helicone or generic usage export into workload lines, in the browser.
 * Only counts, model names, times and costs are read; prompt and reply columns are never kept.
 * What the file doesn't say stays unknown: it is listed for the user, not filled in quietly.
 */

export const MAX_IMPORT_BYTES = 25 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 200_000;

export type UsageSource = "langfuse" | "helicone" | "generic";

export interface UsageCall {
  id?: string;
  model: string;
  name: string;
  at?: number;
  input: number;
  output: number;
  /** Undefined = the export doesn't say, which is different from zero. */
  cached?: number;
  costUsd?: number;
}

export interface UsageGroup {
  name: string;
  /** Model name exactly as the export wrote it. */
  model: string;
  modelId: string;
  calls: number;
  avgInput: number;
  avgOutput: number;
  /** Measured share of input tokens read from cache, or undefined when not in the file. */
  cachedPct?: number;
  billedUsd?: number;
}

export interface UsageImport {
  source: UsageSource;
  rows: number;
  used: number;
  duplicates: number;
  /** Rows left out because they have no model or token counts (spans, events, failed calls). */
  skipped: number;
  /** Days between the first and last call, rounded up. Undefined with no usable dates. */
  days?: number;
  groups: UsageGroup[];
  billedUsd?: number;
}

export type ImportResult = { ok: true; data: UsageImport } | { ok: false; message: string };

type Row = Record<string, unknown>;

// ── Parsing ─────────────────────────────────────────────────────────────────────────────────

/** RFC 4180 CSV: quoted fields, doubled quotes, commas and line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
      field = "";
      if (rows.length > MAX_IMPORT_ROWS + 1) return rows;
    } else field += c;
  }
  row.push(field);
  if (row.length > 1 || row[0] !== "") rows.push(row);
  return rows;
}

function toRows(text: string): Row[] | null {
  const body = text.replace(/^\uFEFF/, "").trim();
  if (body === "") return null;
  if (body[0] === "[" || body[0] === "{") {
    try {
      const parsed: unknown = JSON.parse(body);
      if (Array.isArray(parsed)) return parsed.filter(isRow);
      if (isRow(parsed)) {
        const inner = parsed.data ?? parsed.observations;
        return Array.isArray(inner) ? inner.filter(isRow) : [parsed];
      }
    } catch {
      // Not one JSON document, so try one per line.
    }
    const rows: Row[] = [];
    for (const line of body.split(/\r?\n/)) {
      if (!line.trim()) continue;
      try {
        const parsed: unknown = JSON.parse(line);
        if (isRow(parsed)) rows.push(parsed);
      } catch {
        return null;
      }
    }
    return rows;
  }
  const [head, ...rest] = parseCsv(body);
  if (!head || head.length < 2) return null;
  const keys = head.map((h) => h.trim());
  return rest.map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i] ?? ""])));
}

const isRow = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);

// ── Reading one row ─────────────────────────────────────────────────────────────────────────

/** Nested objects arrive as objects in JSON and as JSON text in CSV. */
function nested(v: unknown): Row {
  if (isRow(v)) return v;
  if (typeof v === "string" && v.trim().startsWith("{")) {
    try {
      const parsed: unknown = JSON.parse(v);
      if (isRow(parsed)) return parsed;
    } catch {
      return {};
    }
  }
  return {};
}

function num(...values: unknown[]): number | undefined {
  for (const v of values) {
    if (v === null || v === undefined || v === "") continue;
    const n = typeof v === "number" ? v : Number(String(v).replace(/[$,\s]/g, ""));
    if (Number.isFinite(n) && n >= 0) return n;
  }
  return undefined;
}

function str(...values: unknown[]): string {
  for (const v of values) if (typeof v === "string" && v.trim()) return v.trim();
  return "";
}

function time(...values: unknown[]): number | undefined {
  for (const v of values) {
    if (v === null || v === undefined || v === "") continue;
    const n = Number(v);
    // Epoch seconds or milliseconds, otherwise an ISO date.
    const t = Number.isFinite(n) ? (n < 1e11 ? n * 1000 : n) : Date.parse(String(v));
    if (Number.isFinite(t)) return t;
  }
  return undefined;
}

/** First column whose name matches, ignoring case, spaces, dots and underscores. */
function pick(row: Row, ...names: string[]): unknown {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
  const wanted = names.map(norm);
  for (const w of wanted)
    for (const k of Object.keys(row)) if (norm(k) === w && row[k] !== "") return row[k];
  return undefined;
}

function detect(keys: Set<string>): UsageSource {
  if (keys.has("usageDetails") || (keys.has("traceId") && keys.has("startTime"))) return "langfuse";
  if (
    [...keys].some((k) => /^helicone/i.test(k)) ||
    keys.has("request_created_at") ||
    (keys.has("promptTokens") && keys.has("requestText"))
  )
    return "helicone";
  return "generic";
}

function fromLangfuse(r: Row): UsageCall | null {
  // Traces, spans and events repeat their children's usage; only generations are model calls.
  const type = str(r.type).toUpperCase();
  if (type && type !== "GENERATION") return null;
  const usage = nested(r.usageDetails);
  const total = nested(r.usage);
  const cached = num(
    usage.input_cached_tokens,
    usage.cache_read_input_tokens,
    usage.input_cache_read,
  );
  const base = num(r.inputUsage, usage.input, total.input, r.promptTokens);
  const output = num(r.outputUsage, usage.output, total.output, r.completionTokens);
  if (base === undefined || output === undefined) return null;
  // Langfuse stores cached tokens beside `input`, not inside it, and `inputUsage` may be either
  // the plain count or the sum of every input kind. The total tells the two apart.
  const writes = num(usage.cache_creation_input_tokens, usage.input_cache_creation) ?? 0;
  const plain = num(usage.input);
  const input = plain !== undefined ? plain + (cached ?? 0) + writes : base;
  return {
    id: str(r.id) || undefined,
    model: str(r.model, r.providedModelName),
    name: str(r.name) || "Unnamed calls",
    at: time(r.startTime, r.createdAt),
    input,
    output,
    cached,
    costUsd: num(r.totalCost, r.calculatedTotalCost, nested(r.costDetails).total),
  };
}

function fromHelicone(r: Row): UsageCall | null {
  const props = nested(r.request_properties ?? r.customProperties ?? r.properties);
  const input = num(r.prompt_tokens, r.promptTokens);
  const output = num(r.completion_tokens, r.completionTokens);
  if (input === undefined || output === undefined) return null;
  return {
    id: str(r.request_id, r.id, r.requestId) || undefined,
    model: str(r.request_model, r.model, r.response_model, r.model_override),
    name:
      str(pick(props, "feature", "app", "environment", "promptId"), pick(r, "feature", "app")) ||
      "All requests",
    at: time(r.request_created_at, r.createdAt),
    input,
    output,
    cached: num(r.prompt_cache_read_tokens, r.promptCacheReadTokens),
    costUsd: num(r.cost, r.costUSD, r.cost_usd),
  };
}

function fromGeneric(r: Row): UsageCall | null {
  const input = num(
    pick(r, "input_tokens", "prompt_tokens", "tokens_in", "input", "tokens_prompt"),
  );
  const output = num(
    pick(r, "output_tokens", "completion_tokens", "tokens_out", "output", "tokens_completion"),
  );
  if (input === undefined || output === undefined) return null;
  return {
    id: str(pick(r, "id", "request_id", "generation_id")) || undefined,
    model: str(pick(r, "model", "model_name", "model_id", "model_permaslug")),
    name:
      str(pick(r, "feature", "app", "app_name", "project", "name", "label", "key_name")) ||
      "All requests",
    at: time(pick(r, "timestamp", "created_at", "date", "time", "start_time")),
    input,
    output,
    cached: num(pick(r, "cached_tokens", "cache_read_tokens", "cached_input_tokens")),
    costUsd: num(pick(r, "cost_usd", "cost", "total_cost", "spend")),
  };
}

// ── Models ──────────────────────────────────────────────────────────────────────────────────

const slug = (s: string) =>
  s
    .toLowerCase()
    .split("/")
    .at(-1)!
    .replace(/[@:].*$/, "")
    .replace(/[-_]?(20\d{2}-?\d{2}-?\d{2}|latest|preview)$/, "")
    .replace(/[^a-z0-9]/g, "");

const BY_SLUG = new Map<string, string>();
for (const m of MODELS) BY_SLUG.set(slug(m.modelId), m.modelId);

/** Our id for a model name in an export, or "" so the user picks. Never a near miss. */
export function matchModel(name: string): string {
  return BY_SLUG.get(slug(name)) ?? "";
}

// ── Import ──────────────────────────────────────────────────────────────────────────────────

export function importUsage(text: string): ImportResult {
  if (text.length > MAX_IMPORT_BYTES)
    return { ok: false, message: "This file is over 25 MB. Export a shorter date range." };
  const rows = toRows(text);
  if (!rows || rows.length === 0)
    return {
      ok: false,
      message: "We couldn’t read this file. Use a CSV, JSON or JSONL export with one call per row.",
    };
  if (rows.length > MAX_IMPORT_ROWS)
    return { ok: false, message: "This file has over 200,000 rows. Export a shorter date range." };

  const keys = new Set(rows.slice(0, 20).flatMap((r) => Object.keys(r)));
  const source = detect(keys);
  const read = { langfuse: fromLangfuse, helicone: fromHelicone, generic: fromGeneric }[source];

  const seen = new Set<string>();
  let duplicates = 0;
  let skipped = 0;
  let first = Infinity;
  let last = -Infinity;
  const groups = new Map<string, UsageCall[]>();
  for (const row of rows) {
    const call = read(row);
    if (!call || !call.model || call.input + call.output === 0) {
      skipped += 1;
      continue;
    }
    if (call.id) {
      if (seen.has(call.id)) {
        duplicates += 1;
        continue;
      }
      seen.add(call.id);
    }
    if (call.at !== undefined) {
      first = Math.min(first, call.at);
      last = Math.max(last, call.at);
    }
    const key = `${call.name}\u0000${call.model}`;
    const list = groups.get(key);
    if (list) list.push(call);
    else groups.set(key, [call]);
  }
  if (groups.size === 0)
    return {
      ok: false,
      message:
        "No model calls found. Each row needs a model name and input and output token counts.",
    };

  const sum = (calls: UsageCall[], f: (c: UsageCall) => number) =>
    calls.reduce((s, c) => s + f(c), 0);
  /** A total is only stated when every call in it has the number. */
  const known = (calls: UsageCall[], f: (c: UsageCall) => number | undefined) =>
    calls.every((c) => f(c) !== undefined) ? sum(calls, (c) => f(c)!) : undefined;

  const list = [...groups.values()]
    .map((calls): UsageGroup => {
      const input = sum(calls, (c) => c.input);
      const cached = known(calls, (c) => c.cached);
      return {
        name: calls[0].name.slice(0, 60),
        model: calls[0].model.slice(0, 80),
        modelId: matchModel(calls[0].model),
        calls: calls.length,
        avgInput: Math.max(1, Math.round(input / calls.length)),
        avgOutput: Math.max(1, Math.round(sum(calls, (c) => c.output) / calls.length)),
        cachedPct: cached === undefined || input === 0 ? undefined : (cached / input) * 100,
        billedUsd: known(calls, (c) => c.costUsd),
      };
    })
    .sort((a, b) => b.calls * (b.avgInput + b.avgOutput) - a.calls * (a.avgInput + a.avgOutput));

  const used = sum([...groups.values()].flat(), () => 1);
  const billed = list.every((g) => g.billedUsd !== undefined)
    ? list.reduce((s, g) => s + g.billedUsd!, 0)
    : undefined;
  return {
    ok: true,
    data: {
      source,
      rows: rows.length,
      used,
      duplicates,
      skipped,
      days: last >= first ? Math.max(1, Math.ceil((last - first) / 86_400_000)) : undefined,
      groups: list,
      billedUsd: billed,
    },
  };
}

const TASK_WORDS: [RegExp, DraftLine["taskType"]][] = [
  [/classif|tag|label|extract|moderat|triage/i, "classification_extraction"],
  [/summar|digest|recap/i, "summarisation"],
  [/agent|tool/i, "agentic_multistep"],
  [/code|review|autocomplete/i, "code_generation"],
  [/rag|docs?\b|search|knowledge|q&a|qa\b/i, "rag_qa"],
];

/** Editable lines for the form. `days` is how much time the export covers. */
export function linesFromImport(data: UsageImport, days: number, limit = 20): DraftLine[] {
  return data.groups.slice(0, limit).map((g) => {
    const task = TASK_WORDS.find(([re]) => re.test(g.name))?.[1] ?? "chat";
    const inferred: DraftLine["inferred"] = {
      taskType: `Read from the name “${g.name}”. Check it: model ratings are per task.`,
      batchPct: "An export can’t show whether anyone is waiting. Set it if this can run overnight.",
      requestsPerMonth: `${g.calls.toLocaleString("en-US")} calls over ${days} ${days === 1 ? "day" : "days"}, scaled to 30.`,
    };
    if (g.cachedPct === undefined)
      inferred.prefixPct =
        "Cached tokens aren’t in this export, so we left the repeated prefix at 0.";
    else
      inferred.prefixPct = `At least this much repeats: ${Math.round(g.cachedPct)}% of input tokens were read from cache.`;
    return defaultLine({
      label: g.name.trim().slice(0, 60) || "Unnamed calls",
      modelId: g.modelId,
      requestsPerMonth: Math.max(1, Math.round((g.calls / days) * 30)),
      avgInputTokens: Math.max(1, Math.round(g.avgInput)),
      avgOutputTokens: Math.max(1, Math.round(g.avgOutput)),
      taskType: task,
      prefixPct: Math.min(95, Math.round(g.cachedPct ?? 0)),
      batchPct: 0,
      // Shown beside the hit-rate field, never copied into it: this is a share of all input, and
      // an export doesn't say how much of each request was the repeated prefix.
      ...(g.cachedPct === undefined ? {} : { exportCachedPct: g.cachedPct }),
      inferred,
    });
  });
}
