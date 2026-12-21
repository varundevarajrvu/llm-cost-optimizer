import { BRAND } from "@/lib/brand";

// Local join: this renders in server components, which can't call helpers from client modules.
const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

/**
 * The Tokenfloor mark: a coin resting on a floor line (the bill, at the floor it should be).
 * One component so every page shows the same mark; `tone` picks colours for light or dark bands.
 */
export function Wordmark({
  size = "md",
  tone = "light",
  className,
}: {
  size?: "sm" | "md";
  tone?: "light" | "dark";
  className?: string;
}) {
  const px = size === "sm" ? 16 : 20;
  return (
    <span
      className={cx(
        "inline-flex items-center gap-2",
        tone === "dark" ? "text-[#f6f1e7]" : "text-ink",
        className,
      )}
    >
      <svg width={px} height={px} viewBox="0 0 20 20" aria-hidden>
        <circle cx="10" cy="8" r="6" fill={tone === "dark" ? "var(--lime)" : "var(--accent)"} />
        <rect x="1" y="16" width="18" height="2.5" rx="1.25" fill="currentColor" />
      </svg>
      <span
        className={cx(
          "font-serif leading-none tracking-tight",
          size === "sm" ? "text-xl" : "text-[26px]",
        )}
      >
        {BRAND.name}
      </span>
    </span>
  );
}
