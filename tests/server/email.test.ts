import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as leadPost } from "@/app/api/lead/route";
import { POST as alertPost } from "@/app/api/alerts/route";
import { GET as unsubscribeGet } from "@/app/api/unsubscribe/route";
import { HERO_WORKLOAD } from "@/content/examples";
import { PRESETS } from "@/content/presets";
import { formatUsd } from "@/engine/money";
import { leadOutcome } from "@/lib/leads";
import { demoReport } from "@/server/demo-report";
import { alertConfirmationEmail, reportEmail, sendReportEmail } from "@/server/email";
import { buildReport } from "@/server/reports";
import { getStore, type MemoryStore } from "@/server/store";
import { unsubscribeUrl, verifyUnsubscribe } from "@/server/unsubscribe";

const opts = {
  to: "someone@example.com",
  reportUrl: "https://example.test/r/abcdefghijkl",
  report: demoReport(),
};

function post(body: unknown, ip: string) {
  return new Request("http://localhost/api", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.stubEnv("EMAIL_FROM", "Tokenfloor <onboarding@resend.dev>");
  vi.stubEnv("RATE_LIMIT_SALT", "test-salt");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "log").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("report email", () => {
  it("has the yearly saving in the subject, the headline numbers, one line per workload and the link", () => {
    const m = reportEmail(opts.report, opts.reportUrl);
    expect(m.subject).toBe("Your Tokenfloor report: save $7,885 a year");
    expect(m.text).toContain("Today: $1,058 a month");
    expect(m.text).toContain("- Support bot: $338 to ");
    expect(m.text).toContain("- Nightly ticket tagging: $720 to ");
    expect(m.html).toContain(opts.reportUrl);
    expect(m.text).toContain(`Open your report: ${opts.reportUrl}`);
  });

  it("quotes the same scenarios as the report page it links to", () => {
    const { buckets } = opts.report.result.totals;
    const m = reportEmail(opts.report, opts.reportUrl);
    for (const [title, b] of [
      ["Keep the models", buckets.safe],
      ["Same provider", buckets.lowRisk],
      ["Open to anything", buckets.needsTesting],
    ] as const)
      expect(m.text).toContain(`${title}: ${formatUsd(b.monthlyMicros, { cents: false })} a month`);
  });

  it("says a lean setup is efficient instead of quoting a saving", () => {
    const lean = buildReport(PRESETS.find((p) => p.id === "lean")!.lines);
    expect(reportEmail(lean, opts.reportUrl).subject).toBe(
      "Your Tokenfloor report: your setup is already efficient",
    );
  });

  it("returns Resend's message id when it sends", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ id: "msg_123" })),
    );
    expect(await sendReportEmail(opts)).toEqual({ sent: true, id: "msg_123" });
  });

  it("says the sender is restricted when Resend refuses an outside address (test sender, 403)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status: 403 })),
    );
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
    expect(await sendReportEmail(opts)).toEqual({ sent: false, reason: "restricted" });
  });

  it("reports other failures as failed, and skips cleanly when not configured", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status: 500 })),
    );
    expect(await sendReportEmail(opts)).toEqual({ sent: false, reason: "failed" });
    vi.stubEnv("RESEND_API_KEY", "");
    expect(await sendReportEmail(opts)).toEqual({ sent: false, reason: "not_configured" });
  });
});

describe("lead capture when the email fails", () => {
  it("still saves the lead and answers ok with emailed: false and the report link", async () => {
    const store = getStore() as MemoryStore;
    const report = buildReport(HERO_WORKLOAD);
    await store.saveReport(report);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status: 500 })),
    );

    const res = await leadPost(
      post({ reportId: report.id, email: "Lead@Example.com", wantsCall: true }, "10.0.0.1"),
    );
    const body = await res.json();
    expect(body).toMatchObject({ ok: true, emailed: false, emailRestricted: false });
    expect(body.reportUrl).toMatch(new RegExp(`/r/${report.id}$`));
    expect(
      store.leads.some((l) => l.email === "lead@example.com" && l.reportId === report.id),
    ).toBe(true);
  });

  it("keeps a call request from someone who already saved the same report", async () => {
    const store = getStore() as MemoryStore;
    const report = buildReport(HERO_WORKLOAD);
    await store.saveReport(report);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ id: "msg_1" })),
    );
    const lead = { reportId: report.id, email: "again@example.com" };
    await leadPost(post({ ...lead, wantsCall: false }, "10.0.0.3"));
    const res = await leadPost(post({ ...lead, wantsCall: true }, "10.0.0.3"));
    expect(await res.json()).toMatchObject({ ok: true, duplicate: true });
    const saved = store.leads.filter((l) => l.reportId === report.id);
    expect(saved).toHaveLength(1);
    expect(saved[0].wantsCall).toBe(true);
  });

  it("stores nothing for a bot that fills the hidden field, and stops at five an hour", async () => {
    const store = getStore() as MemoryStore;
    const report = buildReport(HERO_WORKLOAD);
    await store.saveReport(report);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ id: "msg_1" })),
    );
    const send = (n: number, extra = {}) =>
      leadPost(post({ reportId: report.id, email: `p${n}@example.com`, ...extra }, "10.0.0.4"));
    const bot = await send(0, { website: "spam" });
    expect(bot.status).toBe(200);
    expect(store.leads.some((l) => l.reportId === report.id)).toBe(false);
    const codes = [];
    for (let n = 1; n <= 6; n++) codes.push((await send(n)).status);
    expect(codes).toEqual([200, 200, 200, 200, 200, 429]);
  });

  it("tells the user exactly what happened", () => {
    expect(leadOutcome({ email: "a@b.co", emailed: true, wantsCall: false })).toEqual({
      text: "Report sent to a@b.co.",
      showLink: false,
    });
    expect(leadOutcome({ email: "a@b.co", emailed: true, wantsCall: true }).text).toBe(
      "Report sent to a@b.co. Meterline will be in touch to find a time.",
    );
    expect(leadOutcome({ email: "a@b.co", emailed: false, wantsCall: false })).toEqual({
      text: "Saved, but the email didn’t send. Here’s your link:",
      showLink: true,
      note: undefined,
    });
  });
});

describe("price-drop signup and one-click unsubscribe", () => {
  it("signs links so they only work for their own address", () => {
    const url = new URL(unsubscribeUrl("a@b.co")!);
    const token = url.searchParams.get("t")!;
    expect(verifyUnsubscribe("a@b.co", token)).toBe(true);
    expect(verifyUnsubscribe("someone-else@b.co", token)).toBe(false);
    expect(verifyUnsubscribe("a@b.co", `${token.slice(0, -1)}x`)).toBe(false);
  });

  it("sends a confirmation with the unsubscribe link, and the link removes the signup", async () => {
    const store = getStore() as MemoryStore;
    const sent: { headers?: Record<string, string>; text: string }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init: RequestInit) => {
        sent.push(JSON.parse(String(init.body)));
        return Response.json({ id: "msg_alert" });
      }),
    );
    const res = await alertPost(
      post({ email: "alerts@example.com", modelIds: ["gpt-4o"] }, "10.0.0.2"),
    );
    expect(await res.json()).toMatchObject({ ok: true, duplicate: false, emailed: true });
    expect(store.alerts.has("alerts@example.com")).toBe(true);
    expect(sent[0].headers?.["List-Unsubscribe"]).toContain("/api/unsubscribe?");

    const link = unsubscribeUrl("alerts@example.com")!;
    const page = await unsubscribeGet(new Request(link));
    expect(page.status).toBe(200);
    expect(store.alerts.has("alerts@example.com")).toBe(false);

    const forged = await unsubscribeGet(new Request(link.replace(/t=[^&]+/, "t=forged")));
    expect(forged.status).toBe(400);
  });

  it("puts the models in the confirmation text", () => {
    const m = alertConfirmationEmail(["GPT-4o (legacy)"], "https://example.test/u");
    expect(m.text).toContain("GPT-4o (legacy)");
    expect(m.text).toContain("https://example.test/u");
  });
});
