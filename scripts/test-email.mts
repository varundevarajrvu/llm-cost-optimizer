/**
 * Sends one real report email (the /r/demo example) so delivery can be checked by hand.
 * Not run in CI. Needs RESEND_API_KEY and EMAIL_FROM, from the environment or .env.local.
 *
 *   npm run test:email -- you@example.com
 *
 * With Resend's test sender (onboarding@resend.dev) only the Resend account's own address
 * receives mail; anything else comes back as "restricted".
 */
import { existsSync, readFileSync } from "node:fs";
import { siteUrl } from "../src/lib/brand";
import { demoReport } from "../src/server/demo-report";
import { sendReportEmail } from "../src/server/email";

function loadEnvLocal() {
  if (!existsSync(".env.local")) return;
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

async function main() {
  loadEnvLocal();
  const to = process.argv[2];
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    console.error("Usage: npm run test:email -- you@example.com");
    process.exit(2);
  }
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    console.error("Set RESEND_API_KEY and EMAIL_FROM (environment or .env.local) first.");
    process.exit(2);
  }
  const result = await sendReportEmail({
    to,
    reportUrl: `${siteUrl()}/r/demo`,
    report: demoReport(),
  });
  if (result.sent) {
    console.log(
      `Sent. Resend message id: ${result.id ?? "(none returned)"}. Check the inbox and spam.`,
    );
  } else {
    console.error(
      result.reason === "restricted"
        ? "Not sent: Resend's test sender only delivers to your own Resend account address. Verify a domain to email anyone else."
        : `Not sent: ${result.reason}. See the error logged above.`,
    );
    process.exit(1);
  }
}
main();
