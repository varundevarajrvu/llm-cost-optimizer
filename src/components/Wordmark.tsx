import { BRAND } from "@/lib/brand";

/** The mark: a sun resting on a floor line. `tone` picks colours for light or sky backgrounds. */
export function Wordmark({ tone = "light" }: { tone?: "light" | "sky" }) {
  return (
    <span
      className={`inline-flex items-center gap-2 ${tone === "sky" ? "text-white" : "text-ink"}`}
    >
      <svg width={22} height={22} viewBox="0 0 22 22" aria-hidden>
        <circle cx="11" cy="9" r="6" fill="var(--gold)" />
        <rect x="1" y="17" width="20" height="2.5" rx="1.25" fill="currentColor" />
      </svg>
      <span className="font-display text-[21px] leading-none">{BRAND.name}</span>
    </span>
  );
}
