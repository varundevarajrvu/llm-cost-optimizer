import { describe, expect, it } from "vitest";
import { IntakeFieldSchemas } from "@/intake/schema";
import {
  monthlyRequests,
  volumeCorrection,
  volumeExplanation,
  VOLUME_UNITS,
} from "@/intake/volume";

describe("volume: per month is computed in code, not by the model", () => {
  it("converts each period to a month", () => {
    expect(monthlyRequests(200_000, "per_night")).toBe(6_000_000);
    expect(monthlyRequests(200_000, "per_day")).toBe(6_000_000);
    expect(monthlyRequests(10_000, "per_week")).toBe(43_300);
    expect(monthlyRequests(500, "per_hour")).toBe(360_000);
    expect(monthlyRequests(40_000, "per_month")).toBe(40_000);
    // No period: read as a month's worth (and the UI says so) rather than guessing a multiplier.
    expect(monthlyRequests(200_000, "unknown")).toBe(200_000);
    expect(monthlyRequests(200_000, "per_request_total")).toBe(200_000);
    expect(monthlyRequests(0.2, "per_day")).toBe(6);
  });

  it("explains the reading and offers the opposite reading as a one-click fix", () => {
    expect(volumeExplanation(200_000, "per_night")).toBe(
      "We read “200,000 per night” as 6,000,000 a month.",
    );
    expect(volumeCorrection(200_000, "per_night")).toEqual({
      label: "Actually it’s 200,000 per month",
      requestsPerMonth: 200_000,
    });
    expect(volumeExplanation(200_000, "unknown")).toBe(
      "No period was given, so we read “200,000” as 200,000 a month.",
    );
    expect(volumeCorrection(200_000, "unknown").requestsPerMonth).toBe(6_000_000);
  });

  it("rejects a period the schema doesn't know", () => {
    const ok = IntakeFieldSchemas.volumeUnitAsStated.safeParse({
      value: "per_night",
      inferred: false,
      reason: "",
    });
    const bad = IntakeFieldSchemas.volumeUnitAsStated.safeParse({
      value: "per_fortnight",
      inferred: false,
      reason: "",
    });
    expect(ok.success).toBe(true);
    expect(bad.success).toBe(false);
    expect(VOLUME_UNITS).not.toContain("per_fortnight");
  });
});
