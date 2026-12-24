import { describe, expect, it, vi } from "vitest";
import type { IntakeLlm } from "@/intake/client";
import { LIMITS } from "@/server/guards";

// No network: the route gets a fake provider that finds no workload (so nothing is cached).
const fake: IntakeLlm = {
  model: "openai/gpt-oss-20b",
  complete: vi.fn(async () => ({ text: '{"lines": []}', inputTokens: 100, outputTokens: 5 })),
};
vi.mock("@/server/intake-llm", () => ({
  intakeLlmFromEnv: () => fake,
  fallbackLlmFromEnv: () => undefined,
}));

const { POST } = await import("@/app/api/intake/route");

const ask = () =>
  POST(
    new Request("http://localhost/api/intake", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.7" },
      body: JSON.stringify({ text: "hello" }),
    }),
  );

describe("intake route: our own per-IP limit", () => {
  it("keeps 'rate_limited' for our limit, separate from a busy provider", async () => {
    for (let i = 0; i < LIMITS.intakePerMinute.max; i++) {
      expect(await (await ask()).json()).toMatchObject({ reason: "no_workload" });
    }
    const res = await ask();
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ ok: false, reason: "rate_limited" });
  });
});
