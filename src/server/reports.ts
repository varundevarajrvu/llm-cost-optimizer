import { customAlphabet } from "nanoid";
import { analyzeWorkload } from "@/engine/analyze";
import type { WorkloadLine, WorkloadResult } from "@/engine/types";
import type { StoredReport } from "./store";

/** 12 chars from 31 unambiguous symbols ≈ 59 bits: unguessable, and readable aloud. */
export const newReportId = customAlphabet("23456789abcdefghjkmnpqrstuvwxyz", 12);

export const REPORT_ID_PATTERN = /^[23456789abcdefghjkmnpqrstuvwxyz]{12}$/;

/** The server always recomputes: a client can't save a report with made-up numbers. */
export function buildReport(lines: WorkloadLine[], now: Date = new Date()): StoredReport {
  const result = analyzeWorkload(lines);
  return {
    id: newReportId(),
    createdAt: now.toISOString(),
    pricingVersion: result.pricingVersion,
    lines,
    result,
  };
}

export interface PublicReport {
  id: string;
  createdAt: string;
  pricingVersion: string;
  lines: WorkloadLine[];
  result: WorkloadResult;
}

/**
 * What the public /r/[id] page may show. An explicit allow-list, so even if a record ever
 * carried contact details they could not leak into the public page or the OG image.
 */
export function toPublicReport(report: StoredReport): PublicReport {
  return {
    id: report.id,
    createdAt: report.createdAt,
    pricingVersion: report.pricingVersion,
    lines: report.lines.map((l) => ({
      id: l.id,
      label: l.label,
      modelId: l.modelId,
      requestsPerMonth: l.requestsPerMonth,
      avgInputTokens: l.avgInputTokens,
      avgOutputTokens: l.avgOutputTokens,
      taskType: l.taskType,
      quality: l.quality,
      prefixPct: l.prefixPct,
      batchPct: l.batchPct,
      easySharePct: l.easySharePct,
    })),
    result: report.result,
  };
}
