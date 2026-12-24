import { createHash } from "node:crypto";
import { z } from "zod";
import { MAX_INTAKE_CHARS } from "@/intake/schema";
import { FAILURE_MESSAGES, type IntakeFailure, type IntakeResult, runIntake } from "@/intake/run";
import { clientIp, LIMITS, spendCapReached, utcDay, withinLimits } from "@/server/guards";
import { fallbackLlmFromEnv, intakeLlmFromEnv } from "@/server/intake-llm";
import { getRateLimitStore } from "@/server/store";

const BodySchema = z.object({
  text: z.string().max(MAX_INTAKE_CHARS * 2),
  website: z.string().optional(), // honeypot
});

/** Identical descriptions get the same answer without a second paid call (per instance). */
const cache = new Map<string, IntakeResult>();
const CACHE_MAX = 200;

function failure(reason: IntakeFailure, status = 200) {
  return Response.json({ ok: false, reason, message: FAILURE_MESSAGES[reason] }, { status });
}

export async function POST(request: Request) {
  const parsed = BodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("invalid_output", 400);
  if (parsed.data.website) return failure("no_workload"); // bots fill hidden fields

  const text = parsed.data.text.trim();
  if (!text) return failure("empty");
  if (text.length > MAX_INTAKE_CHARS) return failure("too_long");

  const llm = intakeLlmFromEnv();
  if (!llm) return failure("disabled");

  const store = getRateLimitStore();
  const ip = clientIp(request.headers);
  if (!(await withinLimits(store, ip, [LIMITS.intakePerMinute, LIMITS.intakePerDay]))) {
    return failure("rate_limited", 429);
  }

  const cacheKey = createHash("sha256").update(text.toLowerCase()).digest("hex");
  const cached = cache.get(cacheKey);
  if (cached) return Response.json({ ...cached, cached: true });

  if (await spendCapReached(store)) return failure("cap_reached");

  const started = Date.now();
  const fallback = fallbackLlmFromEnv();
  const result = await runIntake(text, llm, fallback);
  if (result.costMicros > 0) {
    await store
      .addLlmUsage(utcDay(), result.costMicros, result.inputTokens, result.outputTokens)
      .catch((err) =>
        console.error(JSON.stringify({ event: "usage_write_failed", error: String(err) })),
      );
  }
  console.log(
    JSON.stringify({
      event: "intake",
      ok: result.ok,
      reason: result.ok ? undefined : result.reason,
      // Which provider answered, and its model id: never a key, URL or the user's text.
      provider: result.provider,
      model: result.provider === "fallback" ? fallback?.model : llm.model,
      fallbackConfigured: !!fallback,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      costMicros: result.costMicros,
      ms: Date.now() - started,
      chars: text.length,
    }),
  );

  if (result.ok) {
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
    cache.set(cacheKey, result);
  }
  return Response.json(result);
}
