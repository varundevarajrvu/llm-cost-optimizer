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
  | "busy"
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

/** Which configured provider gave the final answer (for the log; never a key or URL). */
export type IntakeProvider = "primary" | "fallback";

type Meta = Usage & { provider?: IntakeProvider };

export type IntakeResult =
  | ({ ok: true; lines: DraftLine[]; repairedFields: number } & Meta)
  | ({ ok: false; reason: IntakeFailure; message: string } & Meta);

/** What the user sees when we drop back to the manual form. Short and honest. */
export const FAILURE_MESSAGES: Record<IntakeFailure, string> = {
  empty: "Describe your workload first.",
  too_long: `Please keep the description under ${MAX_INTAKE_CHARS.toLocaleString("en-US")} characters.`,
  disabled: "Plain-English input is switched off right now. Fill in the details below instead.",
  rate_limited: "You’ve used plain-English input a lot in a short time. Fill in the details below.",
  busy: "Our AI helper is busy right now. Try again in a minute, or fill in the details below.",
  cap_reached:
    "Plain-English input has hit today’s usage cap. Fill in the details below; the calculator works the same.",
  timeout: "We couldn’t read that automatically in time. Fill in the details below.",
  provider_error: "We couldn’t read that automatically. Fill in the details below.",
  invalid_output: "We couldn’t read that automatically. Fill in the details below.",
  no_workload:
    "We couldn’t find a workload in that description. Try naming the model, volume and task, or fill in the details below.",
};

const NO_USAGE: Usage = { costMicros: 0, inputTokens: 0, outputTokens: 0 };

const fail = (
  reason: IntakeFailure,
  usage: Usage = NO_USAGE,
  provider?: IntakeProvider,
): IntakeResult => ({
  ok: false,
  reason,
  message: FAILURE_MESSAGES[reason],
  ...usage,
  ...(provider && { provider }),
});

/** The provider, not the user, is out of capacity: worth one try on the backup. */
const isBusy = (err: unknown) =>
  err instanceof LlmHttpError && (err.status === 429 || err.status >= 500);
const isRetryable = (err: unknown) => err instanceof LlmTimeoutError || isBusy(err);

/** Why the last call failed, in words that don't blame the user for a limit on our side. */
function failureFor(err: unknown): IntakeFailure {
  if (err instanceof LlmTimeoutError) return "timeout";
  if (isBusy(err)) return "busy";
  return "provider_error";
}

/** Estimated spend of one intake call, in µ$, priced from our own catalog when we know the model. */
export function intakeCostMicros(model: string, inputTokens: number, outputTokens: number): number {
  const m = MODELS.find((x) => x.modelId === model);
  // Unknown intake model: price it like a mid-tier model so the spend cap stays conservative.
  const inPrice = m?.inputPer1M ?? 2;
  const outPrice = m?.outputPer1M ?? 10;
  return Math.round(inputTokens * inPrice + outputTokens * outPrice);
}

/** Estimated input of a call that timed out (it returned no token counts). */
function timedOutUsage(model: string, text: string): Usage {
  const inputTokens = Math.ceil((INTAKE_SYSTEM_PROMPT.length + buildUserMessage(text).length) / 4);
  return { costMicros: intakeCostMicros(model, inputTokens, 0), inputTokens, outputTokens: 0 };
}

/**
 * Turn a plain-English description into draft lines, or a clear reason to use the manual form.
 * If the primary provider is busy (429, 5xx) or times out and a backup is configured, the backup
 * gets exactly one try. Both calls count toward the spend cap (see `abandoned`).
 */
export async function runIntake(
  text: string,
  llm: IntakeLlm,
  fallback?: IntakeLlm,
): Promise<IntakeResult> {
  const trimmed = text.trim();
  if (!trimmed) return fail("empty");
  if (trimmed.length > MAX_INTAKE_CHARS) return fail("too_long");

  const call = (provider: IntakeLlm) =>
    provider.complete(INTAKE_SYSTEM_PROMPT, buildUserMessage(trimmed), INTAKE_JSON_SCHEMA);

  let completion;
  let answered: IntakeLlm = llm;
  let provider: IntakeProvider = "primary";
  // A 429 or 5xx isn't billed, but a call we gave up on after a timeout may be: count its input
  // (1 token ≈ 4 characters) toward the spend cap, so the backup try can't slip past it.
  let abandoned: Usage = NO_USAGE;
  try {
    completion = await call(llm);
  } catch (err) {
    if (err instanceof LlmTimeoutError) abandoned = timedOutUsage(llm.model, trimmed);
    if (!fallback || !isRetryable(err)) return fail(failureFor(err), abandoned, "primary");
    try {
      completion = await call(fallback);
      answered = fallback;
      provider = "fallback";
    } catch (err2) {
      return fail(failureFor(err2), abandoned, "fallback");
    }
  }

  const usage: Usage = {
    costMicros:
      abandoned.costMicros +
      intakeCostMicros(answered.model, completion.inputTokens, completion.outputTokens),
    inputTokens: abandoned.inputTokens + completion.inputTokens,
    outputTokens: completion.outputTokens,
  };
  const normalized = normalizeIntake(completion.text, trimmed);
  if (!normalized.ok) {
    const reason = normalized.reason === "no_workload" ? "no_workload" : "invalid_output";
    return fail(reason, usage, provider);
  }
  return {
    ok: true,
    lines: normalized.lines,
    repairedFields: normalized.repairedFields,
    ...usage,
    provider,
  };
}
