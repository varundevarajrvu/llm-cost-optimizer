import { BRAND } from "@/lib/brand";

export type EmailResult =
  { sent: true } | { sent: false; reason: "not_configured" | "failed" | "restricted" };

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** Transactional email via Resend's HTTP API. Skips cleanly when not configured. */
export async function sendReportEmail(opts: {
  to: string;
  reportUrl: string;
  monthlySavings: string;
  annualSavings: string;
}): Promise<EmailResult> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) return { sent: false, reason: "not_configured" };

  const url = escapeHtml(opts.reportUrl);
  const html = `<div style="font-family:system-ui,sans-serif;max-width:520px;color:#10211d">
<p style="font-size:13px;color:#5e6b66;margin:0 0 16px">${BRAND.name}</p>
<h1 style="font-size:22px;margin:0 0 8px">Your LLM cost report</h1>
<p style="font-size:15px;margin:0 0 16px">Potential savings: <strong>${escapeHtml(opts.monthlySavings)}/month</strong> (${escapeHtml(opts.annualSavings)}/year).</p>
<p style="margin:0 0 24px"><a href="${url}" style="background:#0e7a56;color:#fff;padding:10px 16px;border-radius:10px;text-decoration:none">Open your report</a></p>
<p style="font-size:13px;color:#5e6b66">Or paste this link: ${url}<br>Prices change often; re-run your numbers any time.</p>
</div>`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        from,
        to: [opts.to],
        subject: `Your LLM bill could drop by ${opts.monthlySavings}/month`,
        html,
        text: `Your LLM cost report: ${opts.reportUrl}\nPotential savings: ${opts.monthlySavings}/month (${opts.annualSavings}/year).`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      // Resend's error body says why (name + message); it never contains the key.
      const err = (await res.json().catch(() => ({}))) as { name?: string; message?: string };
      console.error(
        JSON.stringify({
          event: "email_failed",
          status: res.status,
          name: err.name,
          message: err.message,
        }),
      );
      // Resend's test sender (no verified domain) only delivers to the account owner.
      const restricted =
        res.status === 403 || /testing emails|verify a domain/i.test(err.message ?? "");
      return { sent: false, reason: restricted ? "restricted" : "failed" };
    }
    return { sent: true };
  } catch (err) {
    console.error(JSON.stringify({ event: "email_failed", error: String(err) }));
    return { sent: false, reason: "failed" };
  }
}
