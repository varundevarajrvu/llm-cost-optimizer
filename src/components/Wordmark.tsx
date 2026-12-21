import { BRAND } from "@/lib/brand";

// Local join: this renders in server components, which can't call helpers from client modules.
const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

/**
 * The Tokenfloor mark: two stacked bars (a bill, and the floor it should sit on) beside the
 * serif name. One component so every page shows the same mark.
 */
export function Wordmark({ size = "md", className }: { size?: "sm" | "md"; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2 text-ink", className)}>
      <span
        aria-hidden
        className={cx(
          "flex flex-col justify-end",
          size === "sm" ? "h-3 w-3 gap-[2px]" : "h-4 w-4 gap-[3px]",
        )}
      >
        <span className={cx("w-full bg-ink", size === "sm" ? "h-[2px]" : "h-[3px]")} />
        <span className={cx("w-full bg-accent", size === "sm" ? "h-[2px]" : "h-[3px]")} />
      </span>
      <span
        className={cx(
          "font-serif leading-none tracking-tight",
          size === "sm" ? "text-lg" : "text-2xl",
        )}
      >
        {BRAND.name}
      </span>
    </span>
  );
}
