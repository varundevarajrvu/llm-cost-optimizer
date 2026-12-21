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
