import { describe, expect, it } from "vitest";
import { parseHumanNumber } from "@/lib/parse-number";

const value = (raw: string) => {
  const r = parseHumanNumber(raw);
  return r.ok ? r.value : `error: ${r.error}`;
};

describe("parseHumanNumber", () => {
  it("reads the shorthand people actually type", () => {
    expect(value("40000")).toBe(40_000);
    expect(value("40,000")).toBe(40_000);
    expect(value("40k")).toBe(40_000);
    expect(value("40 K")).toBe(40_000);
    expect(value("1.2M")).toBe(1_200_000);
    expect(value("2 lakh")).toBe(200_000);
    expect(value("3cr")).toBe(30_000_000);
    expect(value("1.5b")).toBe(1_500_000_000);
    expect(value("2e5")).toBe(200_000);
    expect(value("1.5k")).toBe(1_500);
  });

  it("treats an empty field as empty, not zero", () => {
    expect(parseHumanNumber("  ")).toEqual({ ok: true, value: null });
  });

  it("refuses to guess instead of silently corrupting the value", () => {
    // The audit's cases: these used to become 500, 15 and 40 with no warning.
    expect(value("-500")).toMatch(/^error: Must be a positive/);
    expect(value("1.5")).toMatch(/^error: Use a whole number/);
    expect(value("40kk")).toMatch(/^error: Unknown unit/);
    expect(value("forty")).toMatch(/^error: Not a number/);
    expect(value("1e400")).toMatch(/^error: That number is too large/);
  });
});
