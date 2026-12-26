import type { WorkloadLine } from "@/engine/types";
import { ReportLinker } from "./report-link";
import type { DraftLine } from "./workload-draft";

/** Browser-side wrappers for our API routes. Every call resolves; failures carry a message. */

type Fail = { ok: false; message: string; reason?: string };

async function post<T>(url: string, body: unknown): Promise<T | Fail> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => null);
    if (data && typeof data === "object" && "ok" in data) return data as T | Fail;
    return { ok: false, message: "Something went wrong. Please try again." };
  } catch {
    return { ok: false, message: "Network error. Check your connection and try again." };
  }
}

export const api = {
  intake: (text: string, website = "") =>
    post<{ ok: true; lines: DraftLine[]; repairedFields: number }>("/api/intake", {
      text,
      website,
    }),
  report: (lines: WorkloadLine[]) =>
    post<{ ok: true; id: string; url: string }>("/api/report", { lines }),
  lead: (body: {
    reportId: string;
    email: string;
    company?: string;
    role?: string;
    spendBand?: string;
    wantsCall: boolean;
    website: string;
  }) =>
    post<{
      ok: true;
      emailed: boolean;
      emailRestricted?: boolean;
      duplicate?: boolean;
      reportUrl: string;
    }>("/api/lead", body),
  alert: (body: { email: string; modelIds: string[]; website: string }) =>
    post<{ ok: true; duplicate?: boolean; emailed?: boolean }>("/api/alerts", body),
};

/** One linker for the page, so sharing and emailing the same workload reuse one report. */
export const reportLinker = new ReportLinker(api.report);
