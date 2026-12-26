import { COMMITTED_DISCOUNT } from "@/data/assumptions";
import { formatUsd } from "@/engine/money";
import type { Plan } from "@/engine/plan";
import { BRAND } from "@/lib/brand";

/** One row per change, in the order they apply. The model stage is split into its two forms. */
const ROWS = [
  { key: "responseCache", name: "Response cache", how: "Repeat questions never reach a model" },
  { key: "trim", name: "Shorter prompts", how: "Fewer input tokens per request" },
  { key: "switch", name: "Cheaper model", how: "The whole workload moves" },
  { key: "route", name: "Routing", how: "Only easy requests move" },
  { key: "prefixCache", name: "Prefix caching", how: "Repeated text costs less" },
  { key: "batch", name: "Batch", how: "Discount on work that can wait" },
] as const;
/** Shown even when they save nothing, so it's clear they were looked at. */
const ALWAYS = new Set<string>(["switch", "route", "prefixCache", "batch"]);

/**
 * Today's bill down to the plan, one row per change. It is a table, so the numbers are read the
 * same way with or without the bars. Bars share one scale starting at zero. Meterline's discount
 * comes after the total because it is an assumption about a sale, not a saving found here.
 */
export function Waterfall({
  plan,
  caption,
}: {
  plan: Pick<Plan, "stages" | "savings" | "modelSplit" | "committedSavingsMicros">;
  caption?: string;
}) {
  const { stages, savings } = plan;
  const max = Math.max(...stages, 1);
  const pos = (n: number) => `${(n / max) * 100}%`;
  const saved = { ...savings, ...plan.modelSplit };
  const rows = ROWS.filter((r) => saved[r.key] !== 0 || ALWAYS.has(r.key)).map((r, i, shown) => {
    const before = stages[0] - shown.slice(0, i).reduce((sum, x) => sum + saved[x.key], 0);
    return { ...r, before, after: before - saved[r.key] };
  });
  const planned = stages.at(-1)!;
  const cell = "py-2.5 align-middle";
  const total = (label: string, value: number) => (
    <tr>
      <th scope="row" className={`${cell} pr-4 text-left font-semibold`}>
        {label}
      </th>
      <td className={`${cell} hidden w-[44%] sm:table-cell`} aria-hidden>
        <div className="h-6 rounded-r bg-accent" style={{ width: pos(value) }} />
      </td>
      <td className={`${cell} num pl-4 text-right font-semibold`}>
        {formatUsd(value, { cents: true })}
      </td>
    </tr>
  );
  return (
    <table className="w-full text-[15px]">
      <caption className={caption ? "mb-3 text-left text-sm text-muted" : "sr-only"}>
        {caption ?? "Monthly cost today, the effect of each change, and the planned cost"}
      </caption>
      <tbody>
        {total("Today", stages[0])}
        {rows.map((r) => {
          const down = r.after <= r.before;
          return (
            <tr key={r.key} className="border-t border-line/70">
              <th scope="row" className={`${cell} pr-4 text-left font-normal`}>
                {r.name}
                <span className="block text-xs text-muted">{r.how}</span>
              </th>
              <td className={`${cell} hidden sm:table-cell`} aria-hidden>
                {r.after !== r.before && (
                  <div
                    className={`h-6 rounded ${down ? "bg-save" : "bg-danger"}`}
                    style={{
                      marginLeft: pos(Math.min(r.before, r.after)),
                      width: `max(2px, ${pos(Math.abs(r.before - r.after))})`,
                    }}
                  />
                )}
              </td>
              {r.after === r.before ? (
                <td className={`${cell} whitespace-nowrap pl-4 text-right text-muted`}>Not used</td>
              ) : (
                <td className={`${cell} num pl-4 text-right ${down ? "text-save" : "text-danger"}`}>
                  {down ? "−" : "+"}
                  {formatUsd(Math.abs(r.before - r.after), { cents: true })}
                </td>
              )}
            </tr>
          );
        })}
      </tbody>
      <tbody className="border-t border-line">{total("With this plan", planned)}</tbody>
      <tbody className="border-t border-dashed border-line">
        <tr>
          <th scope="row" className={`${cell} pr-4 text-left font-normal`}>
            With {BRAND.partner}
            <span className="block text-xs text-muted">
              Assumes a flat {COMMITTED_DISCOUNT * 100}% off list
            </span>
          </th>
          <td className={`${cell} hidden sm:table-cell`} aria-hidden>
            <div
              className="h-6 rounded-r border border-dashed border-accent bg-accent-soft"
              style={{ width: pos(planned - plan.committedSavingsMicros) }}
            />
          </td>
          <td className={`${cell} num pl-4 text-right`}>
            {formatUsd(planned - plan.committedSavingsMicros, { cents: true })}
          </td>
        </tr>
      </tbody>
    </table>
  );
}
