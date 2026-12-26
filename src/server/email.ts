import { formatUsd } from "@/engine/money";
import { BRAND } from "@/lib/brand";
import { at, describe, LEVELS } from "@/lib/report-levels";
import type { PublicReport } from "./reports";

export type EmailResult =
  | { sent: true; id: string | null }
  | { sent: false; reason: "not_configured" | "failed" | "restricted" };

interface Message {
  to: string;
  subject: string;
  html: string;
  text: string;
  headers?: Record<string, string>;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

const usd = (micros: number) => formatUsd(micros, { cents: false });

/**
 * Transactional email via Resend's HTTP API. Skips cleanly when not configured. Logs Resend's
 * message id on success and its error name/message on failure, never the recipient's address.
 */
export async function sendEmail(kind: "report" | "alert", msg: Message): Promise<EmailResult> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) return { sent: false, reason: "not_configured" };

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        from,
        to: [msg.to],
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
        headers: msg.headers,
      }),
      signal: AbortSignal.timeout(8000),
    });
    const body = (await res.json().catch(() => ({}))) as {
      id?: string;
      name?: string;
      message?: string;
    };
    if (!res.ok) {
      console.error(
        JSON.stringify({
          event: "email_failed",
          kind,
          status: res.status,
          name: body.name,
          message: body.message,
        }),
      );
      // Resend's test sender (no verified domain) only delivers to the account owner.
      const restricted =
        res.status === 403 || /testing emails|verify a domain/i.test(body.message ?? "");
      return { sent: false, reason: restricted ? "restricted" : "failed" };
    }
    console.log(JSON.stringify({ event: "email_sent", kind, id: body.id ?? null }));
    return { sent: true, id: body.id ?? null };
  } catch (err) {
    console.error(JSON.stringify({ event: "email_failed", kind, error: String(err) }));
    return { sent: false, reason: "failed" };
  }
}

/**
 * The report email. Its headline is the same-provider scenario, like the report page it links to,
 * so the two never quote different savings.
 */
export function reportEmail(report: PublicReport, reportUrl: string): Omit<Message, "to"> {
  const { totals } = report.result;
  const { lowRisk, needsTesting } = totals.buckets;
  const yearly = usd(lowRisk.savingsMicros * 12);
  const subject =
    lowRisk.savingsMicros > 0
      ? `Your ${BRAND.name} report: save ${yearly} a year`
      : needsTesting.savingsMicros > 0
        ? `Your ${BRAND.name} report: up to ${usd(needsTesting.savingsMicros * 12)} a year, if tests pass`
        : `Your ${BRAND.name} report: your setup is already efficient`;
  const headline: [string, string][] = [
    ["Today", `${usd(totals.currentMicros)} a month`],
    ...LEVELS.map((l): [string, string] => [
      l.title,
      `${usd(totals.buckets[l.key].monthlyMicros)} a month`,
    ]),
    ["Same provider saves", `${yearly} a year`],
  ];
  const lines = report.result.lines.map((l) => {
    const b = at(l.buckets, "lowRisk");
    return `${l.label}: ${usd(l.stages.current)} to ${usd(b.monthlyMicros)} a month. ${describe(b, l.currentModelId)}.`;
  });
  const note =
    "Estimated at list prices. Quality is not tested, so check a model before you switch.";
  const url = escapeHtml(reportUrl);

  const html = `<div style="font-family:system-ui,sans-serif;max-width:560px;color:#122846">
<p style="font-size:14px;color:#56677f;margin:0 0 16px">${BRAND.name}</p>
<h1 style="font-size:22px;margin:0 0 12px">Your LLM cost report</h1>
<table style="border-collapse:collapse;margin:0 0 20px;font-size:15px">
${headline.map(([k, v]) => `<tr><td style="padding:2px 16px 2px 0;color:#56677f">${k}</td><td><strong>${v}</strong></td></tr>`).join("\n")}
</table>
<h2 style="font-size:16px;margin:0 0 8px">What to change with the same providers</h2>
<ul style="font-size:15px;padding-left:18px;margin:0 0 20px">
${lines.map((l) => `<li style="margin:0 0 8px">${escapeHtml(l)}</li>`).join("\n")}
</ul>
<p style="font-size:14px;color:#56677f;margin:0 0 24px">${note}</p>
<p style="margin:0 0 24px"><a href="${url}" style="background:#154b97;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none">Open your report</a></p>
<p style="font-size:14px;color:#56677f">Or paste this link: ${url}</p>
</div>`;

  const text = [
    "Your LLM cost report",
    ...headline.map(([k, v]) => `${k}: ${v}`),
    "",
    "What to change with the same providers",
    ...lines.map((l) => `- ${l}`),
    "",
    note,
    `Open your report: ${reportUrl}`,
  ].join("\n");

  return { subject, html, text };
}

/** Confirms a price-drop signup and carries a one-click unsubscribe link. */
export function alertConfirmationEmail(
  modelNames: string[],
  unsubscribeUrl: string,
): Omit<Message, "to"> {
  const stack = modelNames.length > 0 ? modelNames.join(", ") : "the models you use";
  const url = escapeHtml(unsubscribeUrl);
  return {
    subject: `${BRAND.name}: we'll tell you when your LLM prices drop`,
    html: `<div style="font-family:system-ui,sans-serif;max-width:520px;color:#122846">
<p style="font-size:13px;color:#56677f;margin:0 0 16px">${BRAND.name}</p>
<p style="font-size:15px;margin:0 0 16px">You're signed up. We'll email you when a price drops for ${escapeHtml(stack)}, and nothing else.</p>
<p style="font-size:13px;color:#56677f">Changed your mind? <a href="${url}">Unsubscribe</a> in one click.</p>
</div>`,
    text: `You're signed up. We'll email you when a price drops for ${stack}, and nothing else.\n\nUnsubscribe in one click: ${unsubscribeUrl}`,
    // Lets mail clients show their own one-click unsubscribe button (RFC 8058).
    headers: {
      "List-Unsubscribe": `<${unsubscribeUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}

/** Kept for callers that only need the report email. */
export async function sendReportEmail(opts: {
  to: string;
  reportUrl: string;
  report: PublicReport;
}): Promise<EmailResult> {
  return sendEmail("report", { to: opts.to, ...reportEmail(opts.report, opts.reportUrl) });
}
