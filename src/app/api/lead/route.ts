import { z } from "zod";
import { formatUsd } from "@/engine/money";
import { siteUrl } from "@/lib/brand";
import { SPEND_BANDS } from "@/lib/leads";
import { sendReportEmail } from "@/server/email";
import { clientIp, LIMITS, withinLimits } from "@/server/guards";
import { REPORT_ID_PATTERN } from "@/server/reports";
import { getRateLimitStore, getStore } from "@/server/store";

const LeadSchema = z.object({
  reportId: z.string().regex(REPORT_ID_PATTERN),
  email: z.email().max(254),
  company: z.string().trim().max(100).optional(),
  role: z.string().trim().max(100).optional(),
  spendBand: z.enum(SPEND_BANDS).optional(),
  wantsCall: z.boolean().default(false),
  website: z.string().optional(), // honeypot
});

export async function POST(request: Request) {
  const parsed = LeadSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    // Only blame the email when the email is what failed.
    const emailBad = parsed.error.issues.some((i) => i.path[0] === "email");
    const message = emailBad
      ? "Please enter a valid email."
      : "Please check the form and try again.";
    return Response.json({ ok: false, message }, { status: 400 });
  }
  const lead = parsed.data;
  // Bots fill the hidden field. Pretend it worked; store nothing.
  if (lead.website) return Response.json({ ok: true, emailSent: false });

  const store = getStore();
  if (!store) {
    return Response.json(
      { ok: false, message: "Saving isn’t available right now." },
      { status: 503 },
    );
  }
  if (!(await withinLimits(getRateLimitStore(), clientIp(request.headers), [LIMITS.leadPerHour]))) {
    return Response.json(
      { ok: false, message: "Too many requests. Try again later." },
      { status: 429 },
    );
  }

  const report = await store.getReport(lead.reportId);
  if (!report) return Response.json({ ok: false, message: "Report not found." }, { status: 404 });

  const email = lead.email.trim().toLowerCase();
  const { duplicate } = await store.saveLead({
    reportId: report.id,
    email,
    company: lead.company || undefined,
    role: lead.role || undefined,
    spendBand: lead.spendBand,
    wantsCall: lead.wantsCall,
    monthlySavingsMicros: report.result.totals.monthlySavingsMicros,
  });

  const sent = duplicate
    ? { sent: false as const, reason: "duplicate" as const }
    : await sendReportEmail({
        to: email,
        reportUrl: `${siteUrl()}/r/${report.id}`,
        monthlySavings: formatUsd(report.result.totals.monthlySavingsMicros, { cents: false }),
        annualSavings: formatUsd(report.result.totals.annualSavingsMicros, { cents: false }),
      });

  const emailRestricted = !sent.sent && sent.reason === "restricted";
  return Response.json({ ok: true, emailSent: sent.sent, emailRestricted, duplicate });
}
