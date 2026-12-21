import type { WorkloadLine } from "@/engine/types";
import type { DraftLine } from "@/lib/workload-draft";
import { defaultLine, newLineId } from "@/lib/workload-draft";
import {
  IntakeEnvelopeSchema,
  type IntakeFieldName,
  IntakeFieldSchemas,
  MAX_INTAKE_LINES,
  UNKNOWN_MODEL,
} from "./schema";

export type NormalizeResult =
  | { ok: true; lines: DraftLine[]; repairedFields: number }
  | { ok: false; reason: "invalid_json" | "invalid_shape" | "no_workload" };

const FIELD_TO_LINE: Record<IntakeFieldName, keyof WorkloadLine> = {
  label: "label",
  model: "modelId",
  requestsPerMonth: "requestsPerMonth",
  avgInputTokens: "avgInputTokens",
  avgOutputTokens: "avgOutputTokens",
  taskType: "taskType",
  quality: "quality",
  prefixPct: "prefixPct",
  batchPct: "batchPct",
};

const MAX_PREFIX_PCT = 95;

const REPAIRED = "We couldn't read a sensible value here, so we used a default. Please check it.";

/**
 * Turn the model's raw text into form-ready lines, trusting nothing:
 * - not JSON / wrong shape / no lines → caller falls back to the manual form
 * - a single bad field (out of range, wrong type, unknown enum) → that field gets a default and
 *   is marked inferred with an explanation, the rest of the line is kept
 * - unknown model → left blank for the user to pick
 */
export function normalizeIntake(raw: string): NormalizeResult {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, reason: "invalid_json" };
  }
  const envelope = IntakeEnvelopeSchema.safeParse(json);
  if (!envelope.success) return { ok: false, reason: "invalid_shape" };
  if (envelope.data.lines.length === 0) return { ok: false, reason: "no_workload" };

  let repairedFields = 0;
  const lines = envelope.data.lines.slice(0, MAX_INTAKE_LINES).map((rawLine) => {
    const line: DraftLine = { ...defaultLine(), id: newLineId(), inferred: {} };
    const inferred: NonNullable<DraftLine["inferred"]> = {};

    for (const name of Object.keys(IntakeFieldSchemas) as IntakeFieldName[]) {
      const target = FIELD_TO_LINE[name];
      const parsed = IntakeFieldSchemas[name].safeParse(rawLine[name]);
      if (!parsed.success) {
        repairedFields += 1;
        if (name === "model") (line as Record<string, unknown>).modelId = "";
        inferred[target] = REPAIRED;
        continue;
      }
      const { value, inferred: wasInferred, reason } = parsed.data;
      if (name === "model" && value === UNKNOWN_MODEL) {
        line.modelId = "";
        inferred.modelId = "No model was named. Pick the one you use today.";
        continue;
      }
      let clean = name === "prefixPct" || name === "batchPct" ? Math.round(value as number) : value;
      if (name === "prefixPct" && (clean as number) > MAX_PREFIX_PCT) {
        clean = MAX_PREFIX_PCT;
        inferred[target] =
          `Capped at ${MAX_PREFIX_PCT}%: each user's own message is never repeated.`;
      } else if (wasInferred) {
        inferred[target] = reason || "Guessed from your description.";
      }
      (line as Record<string, unknown>)[target] = clean;
    }
    line.inferred = inferred;
    return line;
  });

  return { ok: true, lines, repairedFields };
}
