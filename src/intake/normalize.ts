import { QUALITY_OPTIONS, TASK_LABEL } from "@/components/calculator/labels";
import { MODELS } from "@/data/pricing";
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

/** "Guessed.", "Default", "Inferred from the description": true, but it doesn't say what. */
const VAGUE =
  /^(guess(ed)?|assumed?|inferred|default(ed)?|estimated?|not (stated|mentioned|specified))?( from (your|the) (description|text))?\.?$/i;
const isSpecific = (reason: string) =>
  reason.trim().split(/\s+/).length >= 3 && !VAGUE.test(reason.trim());

const count = (n: number) => n.toLocaleString("en-US");

/** True if `text` contains the number n as a whole number ("30" is not found in "300"). */
function hasNumber(text: string, n: number): boolean {
  return [String(n), count(n), `${n / 1000}k`].some((s) =>
    new RegExp(`(^|[^\\d.,])${s.replace(/[.,]/g, "\\$&")}(?![\\d])`, "i").test(text),
  );
}

const TASK_WORDS: Record<DraftLine["taskType"], RegExp> = {
  chat: /chat|assistant|conversation/i,
  classification_extraction: /classif|extract|tagg|label/i,
  summarisation: /summar/i,
  code_generation: /\bcode|coding/i,
  rag_qa: /\brag\b|q&a|question|document|retriev/i,
  agentic_multistep: /agent/i,
};

const QUALITY_WORDS: Record<DraftLine["quality"], RegExp> = {
  good_enough: /good enough/i,
  must_stay_frontier: /frontier|top model|best model|critical/i,
  cheapest_that_works: /cheapest|cheap|cost matters/i,
};

/**
 * Keep the model's own reason only if it says what was assumed: the number, the label or the
 * model's name. "Default for chat" or "No quality requirement stated" (both seen live) don't.
 */
function namesValue(name: LineFieldName, reason: string, line: DraftLine): boolean {
  if (!isSpecific(reason)) return false;
  switch (name) {
    case "label":
      return reason.toLowerCase().includes(line.label.toLowerCase());
    case "model": {
      const m = MODELS.find((x) => x.modelId === line.modelId);
      const r = reason.toLowerCase();
      return (
        r.includes(line.modelId.toLowerCase()) || (!!m && r.includes(m.displayName.toLowerCase()))
      );
    }
    case "avgInputTokens":
      return hasNumber(reason, line.avgInputTokens);
    case "avgOutputTokens":
      return hasNumber(reason, line.avgOutputTokens);
    case "taskType":
      return TASK_WORDS[line.taskType].test(reason);
    case "quality":
      return QUALITY_WORDS[line.quality].test(reason);
    case "prefixPct":
      return hasNumber(reason, line.prefixPct);
    case "batchPct":
      return line.batchPct === 0
        ? /\b(no|none|nothing|can'?t|cannot|live|real[- ]time)\b/i.test(reason)
        : hasNumber(reason, line.batchPct);
  }
}

/** What we assumed for a guessed field, in words, when the model's own reason doesn't say. */
function assumedReason(name: LineFieldName, line: DraftLine): string {
  const task = TASK_LABEL[line.taskType].toLowerCase();
  switch (name) {
    case "label":
      return `No name given, so we called it “${line.label}”.`;
    case "model": {
      const m = MODELS.find((x) => x.modelId === line.modelId);
      return `Assumed ${m?.displayName ?? line.modelId}, the closest match in our catalog. Change it if you use another model.`;
    }
    case "avgInputTokens":
      return `Not stated: assumed about ${count(line.avgInputTokens)} input tokens per request, typical for ${task}.`;
    case "avgOutputTokens":
      return `Not stated: assumed about ${count(line.avgOutputTokens)} output tokens per request, typical for ${task}.`;
    case "taskType":
      return `Read as ${task} from your description.`;
    case "quality": {
      const label = QUALITY_OPTIONS.find((o) => o.value === line.quality)?.label ?? line.quality;
      return line.quality === "good_enough"
        ? `No quality bar mentioned, so we assumed “${label}”.`
        : `Assumed “${label}” from your description.`;
    }
    case "prefixPct":
      return `Not stated: assumed ${line.prefixPct}% of each request repeats (system prompt, fixed instructions).`;
    case "batchPct":
      return line.batchPct === 0
        ? "Not stated: assumed none of these requests can wait (live traffic)."
        : `Not stated: assumed ${line.batchPct}% of requests can wait up to 24 hours.`;
  }
}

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
    // Guessed fields and the model's reason for each, judged once the whole line is known.
    const guessed = new Map<LineFieldName, string>();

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
      } else if (
        wasInferred ||
        ((name === "prefixPct" || name === "batchPct") && !statesPct(description, clean as number))
      ) {
        guessed.set(name, reason);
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
        const said = volume.data.reason;
        inferred.requestsPerMonth =
          isSpecific(said) && hasNumber(said, volume.data.value)
            ? volume.data.reason
            : `Not stated exactly: assumed about ${count(line.requestsPerMonth)} requests a month.`;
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
    for (const [name, reason] of guessed) {
      const target = FIELD_TO_LINE[name];
      if (inferred[target] !== undefined) continue; // e.g. the agent remap already explained it
      inferred[target] = namesValue(name, reason, line) ? reason : assumedReason(name, line);
    }
    line.inferred = inferred;
    return line;
  });

  return { ok: true, lines, repairedFields };
}
