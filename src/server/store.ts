import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { WorkloadLine, WorkloadResult } from "@/engine/types";

/** A saved report. By construction it holds no email or company: those live in `leads`. */
export interface StoredReport {
  id: string;
  createdAt: string;
  pricingVersion: string;
  lines: WorkloadLine[];
  result: WorkloadResult;
}

export interface LeadRecord {
  reportId: string | null;
  email: string;
  company?: string;
  role?: string;
  spendBand?: string;
  wantsCall: boolean;
  monthlySavingsMicros?: number;
}

export interface Store {
  readonly kind: "supabase" | "memory";
  saveReport(report: StoredReport): Promise<void>;
  getReport(id: string): Promise<StoredReport | null>;
  /**
   * Returns duplicate=true if this email already saved this report. A repeat that asks for a call
   * still records the request.
   */
  saveLead(lead: LeadRecord): Promise<{ duplicate: boolean }>;
  saveAlert(email: string, modelIds: string[]): Promise<{ duplicate: boolean }>;
  /** One-click unsubscribe. Quietly does nothing if the address isn't signed up. */
  deleteAlert(email: string): Promise<void>;
  /** Count this hit in a fixed window and return the count so far (including this one). */
  hit(key: string, windowSeconds: number): Promise<number>;
  getLlmSpend(day: string): Promise<number>;
  addLlmUsage(
    day: string,
    micros: number,
    inputTokens: number,
    outputTokens: number,
  ): Promise<number>;
}

// ── In-memory (local dev and tests only) ──────────────────────────────────────────────────

export class MemoryStore implements Store {
  readonly kind = "memory" as const;
  reports = new Map<string, StoredReport>();
  leads: LeadRecord[] = [];
  alerts = new Map<string, string[]>();
  private counters = new Map<string, number>();
  private spend = new Map<string, number>();

  constructor(private now: () => number = Date.now) {}

  async saveReport(report: StoredReport) {
    this.reports.set(report.id, structuredClone(report));
  }
  async getReport(id: string) {
    const r = this.reports.get(id);
    return r ? structuredClone(r) : null;
  }
  async saveLead(lead: LeadRecord) {
    const known = this.leads.find((l) => l.email === lead.email && l.reportId === lead.reportId);
    if (!known) this.leads.push({ ...lead });
    else if (lead.wantsCall) known.wantsCall = true;
    return { duplicate: known !== undefined };
  }
  async saveAlert(email: string, modelIds: string[]) {
    const duplicate = this.alerts.has(email);
    this.alerts.set(email, modelIds);
    return { duplicate };
  }
  async deleteAlert(email: string) {
    this.alerts.delete(email);
  }
  async hit(key: string, windowSeconds: number) {
    const window = Math.floor(this.now() / 1000 / windowSeconds);
    const k = `${key}@${window}`;
    const count = (this.counters.get(k) ?? 0) + 1;
    this.counters.set(k, count);
    return count;
  }
  async getLlmSpend(day: string) {
    return this.spend.get(day) ?? 0;
  }
  async addLlmUsage(day: string, micros: number) {
    const total = (this.spend.get(day) ?? 0) + micros;
    this.spend.set(day, total);
    return total;
  }
}

// ── Supabase ──────────────────────────────────────────────────────────────────────────────

export class SupabaseStore implements Store {
  readonly kind = "supabase" as const;

  constructor(private db: SupabaseClient) {}

  async saveReport(report: StoredReport) {
    const { error } = await this.db.from("reports").insert({
      id: report.id,
      created_at: report.createdAt,
      pricing_version: report.pricingVersion,
      payload: { lines: report.lines, result: report.result },
    });
    if (error) throw new Error(`saveReport: ${error.message}`);
  }

  async getReport(id: string) {
    const { data, error } = await this.db
      .from("reports")
      .select("id, created_at, pricing_version, payload")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(`getReport: ${error.message}`);
    if (!data) return null;
    return {
      id: data.id,
      createdAt: data.created_at,
      pricingVersion: data.pricing_version,
      lines: data.payload.lines,
      result: data.payload.result,
    } satisfies StoredReport;
  }

  async saveLead(lead: LeadRecord) {
    const { error } = await this.db.from("leads").insert({
      report_id: lead.reportId,
      email: lead.email,
      company: lead.company ?? null,
      role: lead.role ?? null,
      spend_band: lead.spendBand ?? null,
      wants_call: lead.wantsCall,
      monthly_savings_micros: lead.monthlySavingsMicros ?? null,
    });
    if (error?.code === "23505") {
      if (lead.wantsCall) {
        const { error: failed } = await this.db
          .from("leads")
          .update({ wants_call: true })
          .eq("email", lead.email)
          .eq("report_id", lead.reportId);
        if (failed) throw new Error(`saveLead: ${failed.message}`);
      }
      return { duplicate: true };
    }
    if (error) throw new Error(`saveLead: ${error.message}`);
    return { duplicate: false };
  }

  async saveAlert(email: string, modelIds: string[]) {
    const { error } = await this.db
      .from("price_alert_signups")
      .insert({ email, model_ids: modelIds });
    if (error?.code === "23505") {
      await this.db.from("price_alert_signups").update({ model_ids: modelIds }).eq("email", email);
      return { duplicate: true };
    }
    if (error) throw new Error(`saveAlert: ${error.message}`);
    return { duplicate: false };
  }

  async deleteAlert(email: string) {
    const { error } = await this.db.from("price_alert_signups").delete().eq("email", email);
    if (error) throw new Error(`deleteAlert: ${error.message}`);
  }

  async hit(key: string, windowSeconds: number) {
    const { data, error } = await this.db.rpc("rate_limit_hit", {
      p_key: key,
      p_window_seconds: windowSeconds,
    });
    if (error) throw new Error(`rate_limit_hit: ${error.message}`);
    return data as number;
  }

  async getLlmSpend(day: string) {
    const { data, error } = await this.db
      .from("llm_usage_daily")
      .select("spend_micros")
      .eq("day", day)
      .maybeSingle();
    if (error) throw new Error(`getLlmSpend: ${error.message}`);
    return Number(data?.spend_micros ?? 0);
  }

  async addLlmUsage(day: string, micros: number, inputTokens: number, outputTokens: number) {
    const { data, error } = await this.db.rpc("add_llm_usage", {
      p_day: day,
      p_spend_micros: micros,
      p_input_tokens: inputTokens,
      p_output_tokens: outputTokens,
    });
    if (error) throw new Error(`add_llm_usage: ${error.message}`);
    return Number(data);
  }
}

// ── Selection ─────────────────────────────────────────────────────────────────────────────

const globalForStore = globalThis as unknown as { __memoryStore?: MemoryStore };

/**
 * Supabase when configured. Otherwise an in-memory store in development, and null in
 * production: serverless instances don't share memory, so a "saved" report would vanish and
 * share links would 404. Better to say sharing is unavailable than to break links.
 */
export function getStore(): Store | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) {
    return new SupabaseStore(createClient(url, key, { auth: { persistSession: false } }));
  }
  if (process.env.NODE_ENV === "production") return null;
  globalForStore.__memoryStore ??= new MemoryStore();
  return globalForStore.__memoryStore;
}

/** Rate limiting must work even when persistence isn't configured. */
export function getRateLimitStore(): Store {
  const store = getStore();
  if (store) return store;
  globalForStore.__memoryStore ??= new MemoryStore();
  return globalForStore.__memoryStore;
}
