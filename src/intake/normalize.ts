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
import { monthlyRequests, volumeExplanation, volumeNeedsCheck } from "./volume";

export type NormalizeResult =
  | { ok: true; lines: DraftLine[]; repairedFields: number }
  | { ok: false; reason: "invalid_json" | "invalid_shape" | "no_workload" };

type LineFieldName = Exclude<IntakeFieldName, "volumeAsStated" | "volumeUnitAsStated">;

const FIELD_TO_LINE: Record<LineFieldName, keyof WorkloadLine> = {
  label: "label",
  model: "modelId",
  avgInputTokens: "avgInputTokens",
  avgOutputTokens: "avgOutputTokens",
  taskType: "taskType",
  quality: "quality",
  prefixPct: "prefixPct",
  batchPct: "batchPct",
};

const MAX_PREFIX_PCT = 95;

const REPAIRED = "We couldn't read a sensible value here, so we used a default. Please check it.";

/** Shown when a percentage was guessed and the model gave no reason of its own. */
const GUESSED_PCT: Record<"prefixPct" | "batchPct", string> = {
  prefixPct: "Guessed: how much of each request repeats (system prompt, fixed instructions).",
  batchPct: "Guessed: the share of requests that can wait up to 24 hours.",
};

/** A percentage counts as stated only if the description actually says it ("60%", "60 percent"). */
function statesPct(description: string, value: number): boolean {
  return new RegExp(`(^|[^\\d.])${value}\\s*(%|per\\s?cent)`, "i").test(description);
}

const AGENT_LABEL = /\bagents?\b/i;
const CODING_AGENT = /\b(coding|code|dev(eloper)?|software|swe)[\s-]+agents?\b/i;
const AGENTIC_REASON =
  "Described as an agent: priced as multi-step agent work (tool calls, several model calls per task), not one-shot code generation.";

/**
 * Turn the model's raw text into form-ready lines, trusting nothing:
 * - not JSON / wrong shape / no lines → caller falls back to the manual form
 * - a single bad field (out of range, wrong type, unknown enum) → that field gets a default and
 *   is marked inferred with an explanation, the rest of the line is kept
 * - unknown model → left blank for the user to pick
 * - a prefix or can-wait percentage the description doesn't state is marked inferred, whatever
 *   the model says, and an "agent" is never priced as one-shot code generation
 */
export function normalizeIntake(raw: string, description = ""): NormalizeResult {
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

    for (const name of Object.keys(FIELD_TO_LINE) as LineFieldName[]) {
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
      } else if (
        (name === "prefixPct" || name === "batchPct") &&
        !statesPct(description, clean as number)
      ) {
        inferred[target] = reason || GUESSED_PCT[name];
      }
      (line as Record<string, unknown>)[target] = clean;
    }

    // Volume: the model says what was stated; the monthly figure is computed here.
    const volume = IntakeFieldSchemas.volumeAsStated.safeParse(rawLine.volumeAsStated);
    const unit = IntakeFieldSchemas.volumeUnitAsStated.safeParse(rawLine.volumeUnitAsStated);
    if (!volume.success) {
      repairedFields += 1;
      inferred.requestsPerMonth = REPAIRED;
    } else {
      const u = unit.success ? unit.data.value : "unknown";
      if (!unit.success) repairedFields += 1;
      line.requestsPerMonth = Math.min(10_000_000_000, monthlyRequests(volume.data.value, u));
      if (volumeNeedsCheck(u)) {
        line.volumeAsStated = { value: volume.data.value, unit: u };
        inferred.requestsPerMonth = volumeExplanation(volume.data.value, u);
      } else if (volume.data.inferred) {
        inferred.requestsPerMonth = volume.data.reason || "Guessed from your description.";
      }
    }
    // A coding agent calls tools and the model many times per task: agentic, not code generation.
    const singleLine = envelope.data.lines.length === 1;
    if (
      line.taskType === "code_generation" &&
      (AGENT_LABEL.test(line.label) || (singleLine && CODING_AGENT.test(description)))
    ) {
      line.taskType = "agentic_multistep";
      inferred.taskType = AGENTIC_REASON;
    }
    line.inferred = inferred;
    return line;
  });

  return { ok: true, lines, repairedFields };
}
