import { formatUsd } from "@/engine/money";

/**
 * What a shared report says, and where each button goes. Only the public report's own saving and
 * its link are used: no email, company or workload name can reach another site from here.
 */
export function shareText(monthlySavingsMicros: number): string {
  return monthlySavingsMicros > 0
    ? `This LLM bill could drop by ${formatUsd(monthlySavingsMicros, { cents: false })} a month.`
    : "This LLM bill was checked against current list prices.";
}

export type ShareTarget = "email" | "whatsapp" | "linkedin" | "x";

export function shareLink(target: ShareTarget, url: string, text: string): string {
  const [u, t] = [encodeURIComponent(url), encodeURIComponent(text)];
  const both = encodeURIComponent(`${text} ${url}`);
  switch (target) {
    case "email":
      return `mailto:?subject=${t}&body=${both}`;
    case "whatsapp":
      return `https://wa.me/?text=${both}`;
    case "linkedin":
      return `https://www.linkedin.com/sharing/share-offsite/?url=${u}`;
    case "x":
      return `https://x.com/intent/post?text=${t}&url=${u}`;
  }
}
