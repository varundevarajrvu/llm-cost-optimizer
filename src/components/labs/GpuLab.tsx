"use client";

import { useState } from "react";
import { type GpuInputs, gpuBreakEven } from "@/engine/gpu";
import { formatUsd } from "@/engine/money";
import { Button, Card, cx, Field, TextInput } from "../ui";
import type { Workspace } from "../workspace/state";
import { LabHead } from "./shared";

const FIELDS: { key: keyof GpuInputs; label: string; help: string }[] = [
  { key: "gpuUsdPerHour", label: "Price per GPU, $ an hour", help: "From your cloud’s quote." },
  { key: "gpuCount", label: "GPUs", help: "Rented around the clock." },
  {
    key: "tokensPerSecond",
    label: "Tokens a second, all GPUs",
    help: "Input plus output. Measure it with your prompts.",
  },
  { key: "utilisationPct", label: "Busy time, %", help: "Few setups stay above 50%." },
  { key: "opsUsdPerMonth", label: "Upkeep, $ a month", help: "Monitoring, on-call, updates." },
];
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const usd = (n: number) => formatUsd(n * 1e6, { cents: false });

/** Rented GPU against the plan's serverless bill. The numbers here are the user's, not ours. */
export function GpuLab({ ws }: { ws: Workspace }) {
  const [text, setText] = useState<Record<keyof GpuInputs, string>>({
    gpuUsdPerHour: "",
    gpuCount: "1",
    tokensPerSecond: "",
    utilisationPct: "30",
    opsUsdPerMonth: "0",
  });
  const n = Object.fromEntries(
    Object.entries(text).map(([k, v]) => [k, v.trim() === "" ? NaN : Number(v)]),
  ) as unknown as GpuInputs;
  const ready =
    n.gpuUsdPerHour > 0 &&
    n.gpuCount > 0 &&
    n.tokensPerSecond > 0 &&
    n.utilisationPct > 0 &&
    n.utilisationPct <= 100 &&
    n.opsUsdPerMonth >= 0;
  const { plan } = ws;
  const tokens = plan
    ? plan.lines.reduce(
        (s, l) =>
          s +
          l.modelRequests * (l.line.avgInputTokens - l.levers.trimTokens + l.line.avgOutputTokens),
        0,
      )
    : 0;
  const api = (plan?.plannedMicros ?? 0) / 1e6;
  const r = ready && plan ? gpuBreakEven(n, api, tokens) : null;
  const cheaper = r ? r.fits && r.monthlyUsd < api : false;

  return (
    <div className="flex flex-col gap-8">
      <LabHead title="When does your own GPU pay off?">
        Compare your savings plan with renting a GPU for an open model. Speed depends on the model
        and your prompts, so we ask instead of guessing.
      </LabHead>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
          {FIELDS.map((f) => {
            const bad = text[f.key].trim() !== "" && !(n[f.key] >= 0);
            return (
              <Field
                key={f.key}
                label={f.label}
                htmlFor={`gpu-${f.key}`}
                helper={f.help}
                error={bad ? "Enter a number." : undefined}
              >
                <TextInput
                  id={`gpu-${f.key}`}
                  inputMode="decimal"
                  className="num"
                  value={text[f.key]}
                  invalid={bad}
                  onChange={(e) => setText({ ...text, [f.key]: e.target.value })}
                />
              </Field>
            );
          })}
        </Card>
        <Card className="p-5 sm:p-6">
          {!plan ? (
            <>
              <p>Add a workload first, so there’s a bill to compare with.</p>
              <Button type="button" className="mt-4" onClick={() => ws.setTab("workload")}>
                Go to workload
              </Button>
            </>
          ) : !r ? (
            <p className="text-muted">Enter an hourly price and a measured speed to compare.</p>
          ) : (
            <div aria-live="polite">
              <p className="font-display text-3xl">
                {!r.fits
                  ? "This setup is too small for your traffic"
                  : cheaper
                    ? `The GPU would save ${usd(api - r.monthlyUsd)} a month`
                    : `The API is ${usd(r.monthlyUsd - api)} a month cheaper`}
              </p>
              <dl className="num mt-5 text-[15px]">
                {[
                  ["API, with your plan", `${usd(api)} a month`],
                  ["GPU, all in", `${usd(r.monthlyUsd)} a month`],
                  ["You need", `${compact.format(tokens)} tokens a month`],
                  ["It can serve", `${compact.format(r.capacityTokens)} tokens a month`],
                  [
                    "Costs match at",
                    r.breakEvenTokens === null
                      ? "Never, on this setup"
                      : `${compact.format(r.breakEvenTokens)} tokens a month`,
                  ],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 border-t border-line py-2">
                    <dt className="text-muted">{k}</dt>
                    <dd className={cx(k === "It can serve" && !r.fits && "text-danger")}>{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-sm text-muted">
                This assumes an open model can do the job. Check its answers before the arithmetic
                matters.
              </p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
