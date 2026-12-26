import { z } from "zod";
import { WorkloadLineSchema } from "@/engine/schema";
import type { WorkloadLine } from "@/engine/types";
import type { VolumeUnit } from "@/intake/volume";

/**
 * A line as the form holds it: numbers may be NaN while the user is typing, and the model
 * may be "" when the AI intake couldn't map a name to our catalog. `inferred` maps a field
 * to the AI's short reason for guessing it.
 */
export type DraftLine = Omit<WorkloadLine, "modelId"> & {
  modelId: string;
  inferred?: Partial<Record<keyof WorkloadLine, string>>;
  /** The volume as the user described it, when it had to be converted to per month. */
  volumeAsStated?: { value: number; unit: VolumeUnit };
  /** Share of all input tokens an imported export shows as read from cache. For reference only. */
  exportCachedPct?: number;
};

export const STORAGE_KEY = "lco:v1:workload";

let counter = 0;
export function newLineId(): string {
  counter += 1;
  return `line-${Date.now().toString(36)}-${counter}`;
}

export function defaultLine(overrides: Partial<DraftLine> = {}): DraftLine {
  return {
    // Only mint an id when none is given: the initial line is prerendered on the server.
    id: overrides.id ?? newLineId(),
    label: "Support bot",
    modelId: "gpt-6.2-sol",
    requestsPerMonth: 40_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 300,
    taskType: "chat",
    quality: "good_enough",
    prefixPct: 60,
    batchPct: 0,
    ...overrides,
  };
}

/** A blank line for the user to fill in: no model, no numbers. */
export function emptyLine(): DraftLine {
  return defaultLine({
    id: newLineId(),
    label: "",
    modelId: "",
    requestsPerMonth: NaN,
    avgInputTokens: NaN,
    avgOutputTokens: NaN,
    prefixPct: 0,
    batchPct: 0,
  });
}

/**
 * After a plain-English description fails (no workload, bad output, timeout), the lines on
 * screen must not look like they came from it. Lines the user never touched are cleared to one
 * blank line; lines they edited are kept, and the caller says so in the notice.
 */
export function afterFailedIntake(
  lines: DraftLine[],
  edited: boolean,
): { lines: DraftLine[]; keptPrevious: boolean } {
  if (edited) return { lines, keptPrevious: true };
  return { lines: [emptyLine()], keptPrevious: false };
}

export const KEPT_PREVIOUS_NOTE =
  "Showing your previous lines. Your new description didn’t contain a workload, so nothing below came from it.";

export type FieldErrors = Partial<Record<keyof WorkloadLine, string>>;

const MESSAGES: Partial<Record<keyof WorkloadLine, string>> = {
  label: "Give this line a short name.",
  modelId: "Pick the model this workload uses today.",
  requestsPerMonth: "Enter requests per month (1 to 10 billion).",
  avgInputTokens: "Enter average input tokens (1 to 2,000,000).",
  avgOutputTokens: "Enter average output tokens (1 to 1,000,000).",
};

/** Validate one draft; returns the clean line or per-field messages for the form. */
export function validateDraft(
  draft: DraftLine,
): { ok: true; line: WorkloadLine } | { ok: false; errors: FieldErrors } {
  const { inferred: _inferred, volumeAsStated: _volume, exportCachedPct: _seen, ...rest } = draft;
  const parsed = WorkloadLineSchema.safeParse(rest);
  if (parsed.success) return { ok: true, line: parsed.data };
  const errors: FieldErrors = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path[0] as keyof WorkloadLine;
    errors[key] ??= MESSAGES[key] ?? "Check this value.";
  }
  return { ok: false, errors };
}

/**
 * One sentence for the live region above Calculate, or null when nothing blocks it.
 * Missing models get named, because that's what plain-English intake most often leaves blank.
 */
export function blockingSummary(errorsByLine: FieldErrors[]): string | null {
  const bad = errorsByLine.filter((e) => Object.keys(e).length > 0);
  if (bad.length === 0) return null;
  const lines = (n: number) => (n === 1 ? "1 line" : `${n} lines`);
  if (bad.every((e) => Object.keys(e).length === 1 && e.modelId)) {
    return `${lines(bad.length)} ${bad.length === 1 ? "needs" : "need"} a model before we can calculate.`;
  }
  return `${lines(bad.length)} ${bad.length === 1 ? "needs" : "need"} fixing before we can calculate.`;
}

// ── Persistence ─────────────────────────────────────────────────────────────────────────────

const StoredSchema = z.object({
  version: z.literal(1),
  lines: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      modelId: z.string(),
      requestsPerMonth: z.number().nullable(),
      avgInputTokens: z.number().nullable(),
      avgOutputTokens: z.number().nullable(),
      taskType: WorkloadLineSchema.shape.taskType,
      quality: WorkloadLineSchema.shape.quality,
      prefixPct: z.number(),
      batchPct: z.number(),
      easySharePct: z.number().optional(),
      cacheHitPct: z.number().optional(),
      exportCachedPct: z.number().optional(),
    }),
  ),
});

/** NaN doesn't survive JSON, so empty numeric fields are stored as null. */
export function serializeDrafts(lines: DraftLine[]): string {
  return JSON.stringify({
    version: 1,
    lines: lines.map(({ inferred: _inferred, volumeAsStated: _volume, ...l }) => ({
      ...l,
      requestsPerMonth: Number.isFinite(l.requestsPerMonth) ? l.requestsPerMonth : null,
      avgInputTokens: Number.isFinite(l.avgInputTokens) ? l.avgInputTokens : null,
      avgOutputTokens: Number.isFinite(l.avgOutputTokens) ? l.avgOutputTokens : null,
    })),
  });
}

/** Returns null for missing, corrupt or old-version data, so the caller falls back to defaults. */
export function deserializeDrafts(raw: string | null): DraftLine[] | null {
  if (!raw) return null;
  try {
    const parsed = StoredSchema.safeParse(JSON.parse(raw));
    if (!parsed.success || parsed.data.lines.length === 0) return null;
    return parsed.data.lines.map((l) => ({
      ...l,
      requestsPerMonth: l.requestsPerMonth ?? NaN,
      avgInputTokens: l.avgInputTokens ?? NaN,
      avgOutputTokens: l.avgOutputTokens ?? NaN,
    }));
  } catch {
    return null;
  }
}
