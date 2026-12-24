import { type IntakeLlm, OpenAiCompatibleLlm } from "@/intake/client";

export const INTAKE_TIMEOUT_MS = 12_000;

/** True only when explicitly switched on AND a key is present. The tool works fully without it. */
export function aiIntakeEnabled(): boolean {
  return process.env.AI_INTAKE_ENABLED === "true" && !!process.env.LLM_API_KEY;
}

export function intakeLlmFromEnv(): IntakeLlm | null {
  if (!aiIntakeEnabled()) return null;
  return new OpenAiCompatibleLlm({
    baseUrl: process.env.LLM_BASE_URL ?? "https://api.groq.com/openai/v1",
    apiKey: process.env.LLM_API_KEY!,
    model: process.env.LLM_MODEL ?? "openai/gpt-oss-20b",
    timeoutMs: INTAKE_TIMEOUT_MS,
  });
}

/**
 * Optional backup provider, tried once when the primary is busy or times out. Off unless all three
 * of LLM_FALLBACK_BASE_URL, LLM_FALLBACK_API_KEY and LLM_FALLBACK_MODEL are set (and intake is on).
 */
export function fallbackLlmFromEnv(): IntakeLlm | undefined {
  const baseUrl = process.env.LLM_FALLBACK_BASE_URL;
  const apiKey = process.env.LLM_FALLBACK_API_KEY;
  const model = process.env.LLM_FALLBACK_MODEL;
  if (!aiIntakeEnabled() || !baseUrl || !apiKey || !model) return undefined;
  return new OpenAiCompatibleLlm({ baseUrl, apiKey, model, timeoutMs: INTAKE_TIMEOUT_MS });
}
