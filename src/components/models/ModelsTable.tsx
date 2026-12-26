"use client";

import { ExternalLink } from "lucide-react";
import { useMemo, useState } from "react";
import { HERO_WORKLOAD } from "@/content/examples";
import { OTHER_ENDPOINTS } from "@/data/endpoints";
import { MODELS, PROVIDER_NAMES } from "@/data/pricing";
import { getTierPlacement } from "@/data/tiers";
import { formatUsd } from "@/engine/money";
import type { WorkloadLine } from "@/engine/types";
import { formatDate, formatPrice } from "@/lib/format";
import { HOST_MODELS } from "@/lib/host-prices";
import { deserializeDrafts, STORAGE_KEY, validateDraft } from "@/lib/workload-draft";
import { Card, cx, Select, TextInput } from "../ui";
import { HostMatrix } from "./HostMatrix";

interface Row {
  key: string;
  name: string;
  host: string;
  input: number;
  output: number;
  cached?: number;
  context?: number;
  /** Prices for prompts over `above` tokens, where the provider charges more. */
  long?: { above: number; input: number; output: number };
  batch?: number;
  index?: number;
  status: "current" | "legacy" | "preview";
  tools: boolean | null;
  used: boolean;
  sourceUrl: string;
  checkedAt: string;
}

const ROWS: Row[] = [
  ...MODELS.map((m): Row => ({
    key: m.modelId,
    name: m.displayName.replace(/ on (Groq|Together)$/, ""),
    host: PROVIDER_NAMES[m.provider],
    input: m.inputPer1M,
    output: m.outputPer1M,
    cached: m.cacheReadPer1M,
    context: m.contextWindow,
    long: m.longContext && {
      above: m.longContext.aboveInputTokens,
      input: m.longContext.inputPer1M,
      output: m.longContext.outputPer1M,
    },
    batch: m.batchDiscount ?? m.offPeakDiscount,
    index: getTierPlacement(m.modelId, "chat").intelligenceIndex,
    status: m.status,
    tools: m.capabilities.includes("tool_calling"),
    used: true,
    sourceUrl: m.sourceUrl,
    checkedAt: m.checkedAt,
  })),
  ...OTHER_ENDPOINTS.map((e): Row => ({
    key: `${e.host}/${e.model}`,
    name: e.model,
    host: e.host,
    input: e.inputPer1M,
    output: e.outputPer1M,
    cached: e.cacheReadPer1M,
    context: e.contextWindow,
    batch: e.batchInputPer1M && Math.round((1 - e.batchInputPer1M / e.inputPer1M) * 100) / 100,
    status: "current",
    tools: null,
    used: false,
    sourceUrl: e.sourceUrl,
    checkedAt: e.checkedAt,
  })),
];

const HOSTS = [...new Set(ROWS.map((r) => r.host))].sort();
const ctx = (n?: number) =>
  n === undefined
    ? "Not stated"
    : n >= 1e6
      ? `${+(n / 1e6).toFixed(2)}M`
      : `${Math.round(n / 1000)}k`;

function savedLines(): WorkloadLine[] | null {
  try {
    const lines = (deserializeDrafts(localStorage.getItem(STORAGE_KEY)) ?? []).flatMap((d) => {
      const r = validateDraft(d);
      return r.ok ? [r.line] : [];
    });
    return lines.length ? lines : null;
  } catch {
    return null;
  }
}

/** The whole workload at this row's list price: no caching, batch or reasoning adjustment. */
const project = (r: Row, lines: WorkloadLine[]) =>
  lines.reduce((s, l) => {
    const p = r.long && l.avgInputTokens > r.long.above ? r.long : r;
    return s + l.requestsPerMonth * (l.avgInputTokens * p.input + l.avgOutputTokens * p.output);
  }, 0);

type Sort = "cost" | "name" | "input" | "output" | "index" | "context";

export function ModelsTable() {
  const [mine] = useState(savedLines);
  const lines = mine ?? HERO_WORKLOAD;
  const [query, setQuery] = useState("");
  const [host, setHost] = useState("");
  const [minCtx, setMinCtx] = useState(0);
  const [legacy, setLegacy] = useState(false);
  const [toolsOnly, setToolsOnly] = useState(false);
  const [sort, setSort] = useState<Sort>("cost");
  const [picked, setPicked] = useState<string[]>([]);

  const rows = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const by: Record<Sort, (r: Row & { cost: number }) => number | string> = {
      cost: (r) => r.cost,
      name: (r) => r.name.toLowerCase(),
      input: (r) => r.input,
      output: (r) => r.output,
      index: (r) => -(r.index ?? -1),
      context: (r) => -(r.context ?? 0),
    };
    return ROWS.filter(
      (r) =>
        words.every((w) => `${r.name} ${r.host} ${r.key}`.toLowerCase().includes(w)) &&
        (!host || r.host === host) &&
        (r.context ?? 0) >= minCtx &&
        (legacy || r.status !== "legacy") &&
        (!toolsOnly || r.tools === true),
    )
      .map((r) => ({ ...r, cost: project(r, lines) }))
      .sort((a, b) => {
        const [x, y] = [by[sort](a), by[sort](b)];
        return x < y ? -1 : x > y ? 1 : a.name.localeCompare(b.name);
      });
  }, [query, host, minCtx, legacy, toolsOnly, sort, lines]);

  const compare = picked.map((k) => ROWS.find((r) => r.key === k)!);
  const toggle = (k: string) =>
    setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : p.length < 4 ? [...p, k] : p));

  const head = (label: string, key: Sort | null, right = true, wideOnly = false) => (
    <th
      scope="col"
      aria-sort={key && sort === key ? "ascending" : undefined}
      className={cx(
        "py-1 pl-4 font-medium",
        right && "text-right",
        wideOnly && "hidden lg:table-cell",
      )}
    >
      {key ? (
        <button
          type="button"
          onClick={() => setSort(key)}
          className={cx(
            "min-h-11 underline-offset-4 hover:underline",
            sort === key && "font-semibold text-ink",
          )}
        >
          {label}
        </button>
      ) : (
        label
      )}
    </th>
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-3 sm:grid-cols-[1fr_200px_200px]">
        <TextInput
          type="search"
          aria-label="Search models"
          placeholder="Search models or providers"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Select aria-label="Provider" value={host} onChange={(e) => setHost(e.target.value)}>
          <option value="">All providers</option>
          {HOSTS.map((h) => (
            <option key={h}>{h}</option>
          ))}
        </Select>
        <Select
          aria-label="Context window"
          value={minCtx}
          onChange={(e) => setMinCtx(Number(e.target.value))}
        >
          <option value={0}>Any context window</option>
          <option value={200_000}>200k or more</option>
          <option value={1_000_000}>1M or more</option>
        </Select>
      </div>
      <div className="flex flex-wrap items-center gap-x-6">
        {(
          [
            ["Tool calling confirmed", toolsOnly, setToolsOnly],
            ["Include older models", legacy, setLegacy],
          ] as const
        ).map(([label, on, set]) => (
          <label key={label} className="flex min-h-11 items-center gap-2 text-[15px]">
            <input
              type="checkbox"
              checked={on}
              onChange={(e) => set(e.target.checked)}
              className="size-5 accent-[var(--accent)]"
            />
            {label}
          </label>
        ))}
        <p className="num ml-auto text-sm text-muted" role="status">
          {rows.length} of {ROWS.length} prices
        </p>
      </div>

      {compare.length > 1 && (
        <Card className="relative overflow-x-auto p-5">
          <table className="num w-full min-w-[520px] text-[15px]">
            <caption className="font-display mb-3 text-left text-2xl">Side by side</caption>
            <thead>
              <tr>
                <td />
                {compare.map((r) => (
                  <th key={r.key} scope="col" className="pb-2 pl-4 text-left font-medium">
                    {r.name}
                    <span className="block text-sm font-normal text-muted">{r.host}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(
                [
                  [
                    mine ? "Your workload" : "Sample workload",
                    (r) => `${formatUsd(project(r, lines))} a month`,
                  ],
                  ["Input", (r) => formatPrice(r.input)],
                  ["Output", (r) => formatPrice(r.output)],
                  [
                    "Cached input",
                    (r) => (r.cached === undefined ? "None listed" : formatPrice(r.cached)),
                  ],
                  [
                    "Batch or off-peak",
                    (r) => (r.batch ? `${r.batch * 100}% off` : r.used ? "None" : "Not checked"),
                  ],
                  ["Context", (r) => ctx(r.context)],
                  [
                    "Benchmark index",
                    (r) => (r.index === undefined ? "No score" : String(r.index)),
                  ],
                ] as [string, (r: Row) => string][]
              ).map(([label, f]) => (
                <tr key={label} className="border-t border-line/70">
                  <th scope="row" className="py-2 text-left font-normal text-muted">
                    {label}
                  </th>
                  {compare.map((r) => (
                    <td key={r.key} className="py-2 pl-4">
                      {f(r)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Card className="relative overflow-x-auto px-4 sm:px-5">
        <table className="num w-full lg:min-w-[920px] text-[15px]">
          <caption className="sr-only">Model prices per million tokens</caption>
          <thead className="border-b border-line text-left text-sm text-muted">
            <tr>
              <th scope="col" className="w-11 py-1">
                <span className="sr-only">Compare</span>
              </th>
              {head("Model", "name", false)}
              {head(mine ? "Your workload" : "Sample workload", "cost")}
              {head("Input", "input", true, true)}
              {head("Cached", null, true, true)}
              {head("Output", "output", true, true)}
              {head("Context", "context", true, true)}
              {head("Index", "index", true, true)}
              {head("Source", null)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-b border-line/70 last:border-0">
                <td className="py-1">
                  <label className="flex size-11 items-center justify-center">
                    <span className="sr-only">
                      Compare {r.name} on {r.host}
                    </span>
                    <input
                      type="checkbox"
                      checked={picked.includes(r.key)}
                      disabled={!picked.includes(r.key) && picked.length >= 4}
                      onChange={() => toggle(r.key)}
                      className="size-5 accent-[var(--accent)]"
                    />
                  </label>
                </td>
                <th scope="row" className="py-2 pl-4 text-left font-medium">
                  {r.name}
                  {r.status !== "current" && (
                    <span className="ml-2 rounded-full bg-gold-soft px-2 py-px text-sm font-normal text-warn">
                      {r.status === "preview" ? "Preview" : "Older"}
                    </span>
                  )}
                  <span className="block text-sm font-normal text-muted">
                    {r.host}
                    {!r.used && ", price comparison only"}
                  </span>
                </th>
                <td className="py-2 pl-4 text-right font-medium">
                  {r.context !== undefined &&
                  lines.some((l) => l.avgInputTokens + l.avgOutputTokens > r.context!)
                    ? "Prompt too long"
                    : formatUsd(r.cost)}
                  <span className="block text-sm font-normal text-muted lg:hidden">
                    {formatPrice(r.input)} in, {formatPrice(r.output)} out
                  </span>
                </td>
                <td className="hidden py-2 pl-4 text-right lg:table-cell">
                  {formatPrice(r.input)}
                </td>
                <td className="hidden py-2 pl-4 text-right lg:table-cell text-muted">
                  {r.cached === undefined ? "–" : formatPrice(r.cached)}
                </td>
                <td className="hidden py-2 pl-4 text-right lg:table-cell">
                  {formatPrice(r.output)}
                </td>
                <td className="hidden py-2 pl-4 text-right lg:table-cell text-muted">
                  {ctx(r.context)}
                </td>
                <td className="hidden py-2 pl-4 text-right lg:table-cell text-muted">
                  {r.index ?? "–"}
                </td>
                <td className="py-2 pl-4 text-right text-sm">
                  <a
                    href={r.sourceUrl}
                    rel="noopener noreferrer"
                    className="link inline-flex items-center gap-1"
                  >
                    {formatDate(r.checkedAt).replace(/ \d{4}$/, "")}
                    <ExternalLink size={13} aria-hidden />
                    <span className="sr-only">price source for {r.name}</span>
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="py-8 text-center text-muted">No model matches that.</p>}
      </Card>
      <p className="max-w-[80ch] text-sm text-muted">
        Prices are USD per million tokens. The workload column is plain list price, with no caching
        or batch, so rows compare fairly. The index is Artificial Analysis’s general score, not a
        test of your task.
      </p>

      <section aria-labelledby="hosts" className="mt-10">
        <h2 id="hosts" className="font-display scroll-mt-24 text-3xl">
          One model, several hosts
        </h2>
        <p className="mt-2 mb-8 max-w-[65ch] text-muted">
          Open models are sold by more than one company. Here are two of them, side by side. Plans
          don’t use these prices.
        </p>
        <div className="flex flex-col gap-12">
          {HOST_MODELS.map((m) => (
            <HostMatrix
              key={m.modelId}
              model={m}
              lines={lines}
              workload={mine ? "Your workload" : "Sample workload"}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
