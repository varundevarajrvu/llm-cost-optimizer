import { formatUsd } from "@/engine/money";
import type { WorkloadLine } from "@/engine/types";
import { formatDate, formatPrice } from "@/lib/format";
import { cheapestAt, hostMonthlyMicros, type HostModel } from "@/lib/host-prices";

interface Row {
  label: string;
  values: (number | undefined)[];
  show: (n: number) => string;
}

function Value({ row, i, cheapest }: { row: Row; i: number; cheapest: boolean[] }) {
  const v = row.values[i];
  if (v === undefined) return <span className="text-muted">Not published</span>;
  return (
    <>
      {row.show(v)}
      {cheapest[i] && <span className="block text-xs font-medium text-save">Cheapest</span>}
    </>
  );
}

/**
 * One model, one column per host. A table from 640px up, a card per host below that. The whole
 * thing is for comparing: plans never use these prices.
 */
export function HostMatrix({
  model,
  lines,
  workload,
}: {
  model: HostModel;
  lines: WorkloadLine[];
  /** Whose volumes the monthly row uses, e.g. "Your workload". */
  workload: string;
}) {
  const { hosts } = model;
  const rows: Row[] = [
    { label: "Input", values: hosts.map((h) => h.inputPer1M), show: formatPrice },
    { label: "Output", values: hosts.map((h) => h.outputPer1M), show: formatPrice },
    { label: "Cached input", values: hosts.map((h) => h.cacheReadPer1M), show: formatPrice },
    { label: "Batch input", values: hosts.map((h) => h.batchInputPer1M), show: formatPrice },
    { label: "Batch output", values: hosts.map((h) => h.batchOutputPer1M), show: formatPrice },
    {
      label: `${workload} a month`,
      values: hosts.map((h) => hostMonthlyMicros(h, lines)),
      show: (n) => formatUsd(n, { cents: true }),
    },
  ];
  const marks = rows.map((r) => cheapestAt(r.values));
  const caption = `Same model, different hosts. Prices from each host’s own page, checked ${formatDate(hosts[0].checkedAt)}. Quality and speed can differ between hosts.`;
  return (
    <div>
      <table className="num hidden w-full table-fixed text-[15px] sm:table">
        <caption className="mb-3 text-left text-[15px] text-muted">
          <span className="block text-base font-medium text-ink">{model.name}</span>
          {caption}
        </caption>
        <thead>
          <tr className="divide-x divide-line">
            <td className="py-2" />
            {hosts.map((h) => (
              <th key={h.host} scope="col" className="px-3 py-2 text-right font-medium">
                <a href={h.sourceUrl} rel="noopener noreferrer" className="link">
                  {h.host}
                </a>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line border-t border-line">
          {rows.map((r, n) => (
            <tr key={r.label} className="divide-x divide-line align-top">
              <th scope="row" className="py-2.5 pr-3 text-left font-normal text-muted">
                {r.label}
              </th>
              {hosts.map((h, i) => (
                <td key={h.host} className="px-3 py-2.5 text-right">
                  <Value row={r} i={i} cheapest={marks[n]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="sm:hidden">
        <p className="font-medium">{model.name}</p>
        <p className="mb-3 text-[15px] text-muted">{caption}</p>
        <ul className="flex flex-col gap-3">
          {hosts.map((h, i) => (
            <li key={h.host} className="rounded-control border border-line bg-surface p-4">
              <a href={h.sourceUrl} rel="noopener noreferrer" className="link">
                {h.host}
              </a>
              <dl className="num mt-2 divide-y divide-line text-[15px]">
                {rows.map((r, n) => (
                  <div key={r.label} className="flex justify-between gap-4 py-2">
                    <dt className="text-muted">{r.label}</dt>
                    <dd className="text-right">
                      <Value row={r} i={i} cheapest={marks[n]} />
                    </dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-3 text-sm text-muted">
        Per million tokens. The monthly row uses input and output prices only, with no caching or
        batch. {model.notListed}
      </p>
    </div>
  );
}
