import { formatUsd } from "@/engine/money";
import { BRAND } from "@/lib/brand";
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

/** The report email: headline numbers, the top recommendation for each line, and the link. */
export function reportEmail(report: PublicReport, reportUrl: string): Omit<Message, "to"> {
  const { totals } = report.result;
  const saving = totals.annualSavingsMicros > 0;
  const subject = saving
    ? `Your ${BRAND.name} report: save ${usd(totals.annualSavingsMicros)}/yr`
    : `Your ${BRAND.name} report: your setup is already efficient`;
  const lines = report.result.lines.map((l) => ({
    label: l.label,
    from: usd(l.stages.current),
    to: usd(l.stages.afterBatch),
    reason: l.reason,
  }));
  const url = escapeHtml(reportUrl);

  const html = `<div style="font-family:system-ui,sans-serif;max-width:560px;color:#10211d">
<p style="font-size:13px;color:#5e6b66;margin:0 0 16px">${BRAND.name}</p>
<h1 style="font-size:22px;margin:0 0 12px">Your LLM cost report</h1>
<table style="border-collapse:collapse;margin:0 0 20px;font-size:15px">
<tr><td style="padding:2px 16px 2px 0;color:#5e6b66">Today</td><td><strong>${usd(totals.currentMicros)}/mo</strong></td></tr>
<tr><td style="padding:2px 16px 2px 0;color:#5e6b66">Optimised</td><td><strong>${usd(totals.optimisedMicros)}/mo</strong></td></tr>
<tr><td style="padding:2px 16px 2px 0;color:#5e6b66">You could save</td><td><strong style="color:#0e7a56">${usd(totals.annualSavingsMicros)}/yr</strong></td></tr>
</table>
<h2 style="font-size:15px;margin:0 0 8px">Line by line</h2>
<ul style="font-size:14px;padding-left:18px;margin:0 0 24px">
${lines.map((l) => `<li style="margin:0 0 8px"><strong>${escapeHtml(l.label)}</strong>: ${l.from}/mo → ${l.to}/mo. ${escapeHtml(l.reason)}</li>`).join("\n")}
</ul>
<p style="margin:0 0 24px"><a href="${url}" style="background:#0e7a56;color:#fff;padding:10px 16px;border-radius:10px;text-decoration:none">Open your report</a></p>
<p style="font-size:13px;color:#5e6b66">Or paste this link: ${url}<br>Prices change often; re-run your numbers any time.</p>
</div>`;

  const text = [
    "Your LLM cost report",
    `Today: ${usd(totals.currentMicros)}/mo · Optimised: ${usd(totals.optimisedMicros)}/mo · You could save ${usd(totals.annualSavingsMicros)}/yr`,
    "",
    ...lines.map((l) => `- ${l.label}: ${l.from}/mo → ${l.to}/mo. ${l.reason}`),
    "",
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
    html: `<div style="font-family:system-ui,sans-serif;max-width:520px;color:#10211d">
<p style="font-size:13px;color:#5e6b66;margin:0 0 16px">${BRAND.name}</p>
<p style="font-size:15px;margin:0 0 16px">You're signed up. We'll email you when a price drops for ${escapeHtml(stack)}, and nothing else.</p>
<p style="font-size:13px;color:#5e6b66">Changed your mind? <a href="${url}">Unsubscribe</a> in one click.</p>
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
