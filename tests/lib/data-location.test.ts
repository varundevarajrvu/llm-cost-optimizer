import { describe, expect, it } from "vitest";
import { MODELS, PROVIDER_NAMES } from "@/data/pricing";
import { dataLocationNote } from "@/lib/data-location";

const of = (p: string) => MODELS.filter((m) => m.provider === p).map((m) => m.modelId);
const [openai, openai2] = of("openai");
const [anthropic] = of("anthropic");

describe("data-location note", () => {
  it("names the new provider when an option changes it", () => {
    expect(dataLocationNote(openai, [anthropic])).toBe(
      `Your requests would be processed by ${PROVIDER_NAMES.anthropic}. Check where it processes data and whether your contracts allow it.`,
    );
    // Routing keeps today's model for the hard share; only the new provider is named.
    const routed = dataLocationNote(openai, [openai, anthropic]);
    expect(routed).toContain(PROVIDER_NAMES.anthropic);
    expect(routed).not.toContain(PROVIDER_NAMES.openai);
  });
  it("says nothing when the provider stays the same", () => {
    expect(dataLocationNote(openai, [openai])).toBeNull();
    expect(dataLocationNote(openai, [openai2])).toBeNull();
  });
});
