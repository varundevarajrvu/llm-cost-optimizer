/** Monthly LLM API spend bands offered on the lead form. */
export const SPEND_BANDS = ["<$1k", "$1k–$5k", "$5k–$20k", "$20k–$100k", "$100k+"] as const;

/**
 * What to tell someone after they save a report. The lead is always saved; the email may not go
 * out (no verified sending domain, provider down), and then they get the link on screen instead.
 * `note` follows the link, so the sentence that introduces the link stays next to it.
 */
export function leadOutcome(r: {
  email: string;
  emailed: boolean;
  emailRestricted?: boolean;
  duplicate?: boolean;
  wantsCall: boolean;
}): { text: string; showLink: boolean; note?: string } {
  const note = r.wantsCall ? "Meterline will be in touch to find a time." : undefined;
  if (r.emailed) {
    return {
      text: note ? `Report sent to ${r.email}. ${note}` : `Report sent to ${r.email}.`,
      showLink: false,
    };
  }
  if (r.duplicate) {
    return {
      text: `You’ve already saved this report with ${r.email}. Here’s your link:`,
      showLink: true,
      note,
    };
  }
  const why = r.emailRestricted ? " (this demo can only email its owner for now)" : "";
  return {
    text: `Saved, but the email didn’t send${why}. Here’s your link:`,
    showLink: true,
    note,
  };
}
