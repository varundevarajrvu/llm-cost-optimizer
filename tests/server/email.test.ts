import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendReportEmail } from "@/server/email";

const opts = {
  to: "someone@example.com",
  reportUrl: "https://example.test/r/abcdefghijkl",
  monthlySavings: "$1,028",
  annualSavings: "$12,342",
};

describe("report email", () => {
  beforeEach(() => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("EMAIL_FROM", "Tokenfloor <onboarding@resend.dev>");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("says the sender is restricted when Resend refuses an outside address (test sender, 403)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status: 403 })),
    );
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await sendReportEmail(opts)).toEqual({ sent: false, reason: "restricted" });
  });

  it("also treats Resend's 'verify a domain' message as restricted, whatever the status", async () => {
    const body = JSON.stringify({
      name: "validation_error",
      message:
        "You can only send testing emails to your own email address. To send to other recipients, please verify a domain.",
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(body, { status: 422 })),
    );
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await sendReportEmail(opts)).toEqual({ sent: false, reason: "restricted" });
  });

  it("reports other failures as failed, and skips cleanly when not configured", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status: 500 })),
    );
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await sendReportEmail(opts)).toEqual({ sent: false, reason: "failed" });
    vi.stubEnv("RESEND_API_KEY", "");
    expect(await sendReportEmail(opts)).toEqual({ sent: false, reason: "not_configured" });
  });
});
