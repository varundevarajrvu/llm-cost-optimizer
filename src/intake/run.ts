import { MODELS } from "@/data/pricing";
import type { DraftLine } from "@/lib/workload-draft";
import { type IntakeLlm, LlmHttpError, LlmTimeoutError } from "./client";
import { normalizeIntake } from "./normalize";
import { buildUserMessage, INTAKE_SYSTEM_PROMPT } from "./prompt";
import { INTAKE_JSON_SCHEMA, MAX_INTAKE_CHARS } from "./schema";

export type IntakeFailure =
  | "empty"
  | "too_long"
  | "disabled"
  | "rate_limited"
  | "cap_reached"
  | "timeout"
  | "provider_error"
  | "invalid_output"
  | "no_workload";

interface Usage {
  costMicros: number;
  inputTokens: number;
  outputTokens: number;
}

export type IntakeResult =
  | ({ ok: true; lines: DraftLine[]; repairedFields: number } & Usage)
  | ({ ok: false; reason: IntakeFailure; message: string } & Usage);

/** What the user sees when we drop back to the manual form. Short and honest. */
export const FAILURE_MESSAGES: Record<IntakeFailure, string> = {
  empty: "Describe your workload first.",
  too_long: `Please keep the description under ${MAX_INTAKE_CHARS.toLocaleString("en-US")} characters.`,
  disabled: "Plain-English input is switched off right now. Fill in the details below instead.",
  rate_limited: "You’ve used plain-English input a lot in a short time. Fill in the details below.",
  cap_reached:
    "Plain-English input has hit today’s usage cap. Fill in the details below; the calculator works the same.",
  timeout: "We couldn’t read that automatically in time. Fill in the details below.",
  provider_error: "We couldn’t read that automatically. Fill in the details below.",
  invalid_output: "We couldn’t read that automatically. Fill in the details below.",
  no_workload:
    "We couldn’t find a workload in that description. Try naming the model, volume and task, or fill in the details below.",
};

const NO_USAGE: Usage = { costMicros: 0, inputTokens: 0, outputTokens: 0 };

const fail = (reason: IntakeFailure, usage: Usage = NO_USAGE): IntakeResult => ({
  ok: false,
  reason,
  message: FAILURE_MESSAGES[reason],
  ...usage,
});

/** Estimated spend of one intake call, in µ$, priced from our own catalog when we know the model. */
export function intakeCostMicros(model: string, inputTokens: number, outputTokens: number): number {
  const m = MODELS.find((x) => x.modelId === model);
  // Unknown intake model: price it like a mid-tier model so the spend cap stays conservative.
  const inPrice = m?.inputPer1M ?? 2;
  const outPrice = m?.outputPer1M ?? 10;
  return Math.round(inputTokens * inPrice + outputTokens * outPrice);
}

/** Turn a plain-English description into draft lines, or a clear reason to use the manual form. */
export async function runIntake(text: string, llm: IntakeLlm): Promise<IntakeResult> {
  const trimmed = text.trim();
  if (!trimmed) return fail("empty");
  if (trimmed.length > MAX_INTAKE_CHARS) return fail("too_long");

  let completion;
  try {
    completion = await llm.complete(
      INTAKE_SYSTEM_PROMPT,
      buildUserMessage(trimmed),
      INTAKE_JSON_SCHEMA,
    );
  } catch (err) {
    if (err instanceof LlmTimeoutError) return fail("timeout");
    if (err instanceof LlmHttpError && err.status === 429) return fail("rate_limited");
    return fail("provider_error");
  }

  const usage: Usage = {
    costMicros: intakeCostMicros(llm.model, completion.inputTokens, completion.outputTokens),
    inputTokens: completion.inputTokens,
    outputTokens: completion.outputTokens,
  };
  const normalized = normalizeIntake(completion.text, trimmed);
  if (!normalized.ok) {
    return fail(normalized.reason === "no_workload" ? "no_workload" : "invalid_output", usage);
  }
  return { ok: true, lines: normalized.lines, repairedFields: normalized.repairedFields, ...usage };
}
