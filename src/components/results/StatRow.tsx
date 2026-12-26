import { formatUsd } from "@/engine/money";
import { cx } from "../ui";

/** The three numbers to remember, as text that is final when it appears (no counting up). */
export function StatRow({
  currentMicros,
  plannedMicros,
}: {
  currentMicros: number;
  plannedMicros: number;
}) {
  const saved = currentMicros - plannedMicros;
  // Cents where whole dollars would hide the change, as in the headline.
  const cents = currentMicros < 100e6 || (saved !== 0 && Math.abs(saved) < 1e6);
  const month = (n: number) => formatUsd(n, { cents });
  const stats = [
    { label: "Today", value: month(currentMicros), unit: "a month" },
    { label: "With this plan", value: month(plannedMicros), unit: "a month" },
    {
      label: saved < 0 ? "Extra a year" : "Saved a year",
      value: formatUsd(Math.abs(saved) * 12, { cents: false }),
      unit: "if volume and prices hold",
      tone: saved > 0 ? "text-save" : saved < 0 ? "text-danger" : undefined,
    },
  ];
  return (
    <dl className="fade-in num mt-6 grid gap-x-8 gap-y-5 border-y border-line py-5 sm:grid-cols-3 sm:divide-x sm:divide-line sm:py-6">
      {stats.map((s, i) => (
        <div key={s.label} className={cx("flex flex-col", i > 0 && "sm:pl-8")}>
          <dt className="text-[15px] text-muted">{s.label}</dt>
          <dd>
            <span className={cx("font-display block text-4xl leading-tight lg:text-5xl", s.tone)}>
              {s.value}
            </span>
            <span className="text-sm text-muted">{s.unit}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
