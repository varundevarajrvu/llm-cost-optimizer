import { z } from "zod";

// Our CSP forbids eval. Without this, Zod probes `Function("")` to decide whether it can
// compile validators, and every page load logs a CSP violation. Validation works the same.
z.config({ jitless: true });
import { MODEL_IDS } from "@/data/pricing";
import { QUALITY_REQUIREMENTS, TASK_TYPES } from "./types";

/**
 * Validation for a workload. Shared by the manual form, the AI intake (after the model's
 * JSON is parsed) and the API routes, so all three agree on what a valid line is.
 * Bounds are "sane", not "plausible": they reject typos and abuse, not big customers.
 */

const pct = z.number().min(0).max(100);

export const WorkloadLineSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().trim().min(1).max(60),
  modelId: z.enum(MODEL_IDS),
  requestsPerMonth: z.number().int().min(1).max(10_000_000_000),
  avgInputTokens: z.number().int().min(1).max(2_000_000),
  avgOutputTokens: z.number().int().min(1).max(1_000_000),
  taskType: z.enum(TASK_TYPES),
  quality: z.enum(QUALITY_REQUIREMENTS),
  // The user's own message always differs, so a prefix can't be the whole input.
  prefixPct: z.number().min(0).max(95),
  batchPct: pct,
  // Some requests are always hard, and 0 simply means "don't route this line".
  easySharePct: z.number().min(0).max(90).optional(),
  // Accepted a little above the engine's own ceiling, which then applies.
  cacheHitPct: z.number().min(0).max(95).optional(),
});

export const WorkloadSchema = z.object({
  lines: z.array(WorkloadLineSchema).min(1).max(20),
});

export type WorkloadInput = z.infer<typeof WorkloadSchema>;
