import { formatUsd } from "@/engine/money";
import { type Plan, PLAN_LEVERS } from "@/engine/plan";
import { LEVER_NAME } from "@/lib/export-plan";

const HOW: Record<string, string> = {
  responseCache: "Repeat questions never reach a model",
  trim: "Fewer input tokens per request",
  model: "Different model or routing",
  prefixCache: "Repeated text read at the cached rate",
  batch: "Work that can wait, at a discount",
};

/**
 * Today's bill down to the plan, one row per change. It is a table, so the numbers are read the
 * same way with or without the bars. Bars share one scale starting at zero.
 */
export function Waterfall({
  plan,
  caption,
}: {
  plan: Pick<Plan, "stages" | "savings">;
  caption?: string;
}) {
  const { stages, savings } = plan;
  const max = Math.max(...stages, 1);
  const pos = (n: number) => `${(n / max) * 100}%`;
  const rows = PLAN_LEVERS.map((k, i) => ({ k, before: stages[i], after: stages[i + 1] })).filter(
    (r) => savings[r.k] !== 0,
  );
  const cell = "py-2.5 align-middle";
  const total = (label: string, value: number) => (
    <tr>
      <th scope="row" className={`${cell} pr-4 text-left font-semibold`}>
        {label}
      </th>
      <td className={`${cell} hidden w-1/2 sm:table-cell`} aria-hidden>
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
            <tr key={r.k} className="border-t border-line/70" title={HOW[r.k]}>
              <th scope="row" className={`${cell} pr-4 text-left font-normal`}>
                {LEVER_NAME[r.k]}
                <span className="block text-xs text-muted">{HOW[r.k]}</span>
              </th>
              <td className={`${cell} hidden sm:table-cell`} aria-hidden>
                <div
                  className={`h-6 rounded ${down ? "bg-save" : "bg-danger"}`}
                  style={{
                    marginLeft: pos(Math.min(r.before, r.after)),
                    width: `max(2px, ${pos(Math.abs(r.before - r.after))})`,
                  }}
                />
              </td>
              <td className={`${cell} num pl-4 text-right ${down ? "text-save" : "text-danger"}`}>
                {down ? "−" : "+"}
                {formatUsd(Math.abs(r.before - r.after), { cents: true })}
              </td>
            </tr>
          );
        })}
      </tbody>
      <tbody className="border-t border-line">{total("With this plan", stages.at(-1)!)}</tbody>
    </table>
  );
}
