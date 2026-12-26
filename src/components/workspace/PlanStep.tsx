"use client";

import { DEFAULT_CATALOG, findModel } from "@/engine/catalog";
import { formatUsd } from "@/engine/money";
import {
  buildPlan,
  type LinePlan,
  NO_WHAT_IF,
  type PlanSettings,
  type WhatIf,
} from "@/engine/plan";
import { actionsFor, breakEvenText, rankActions, REDO_LABEL } from "@/lib/actions";
import { dataLocationNote } from "@/lib/data-location";
import { HOST_MODELS } from "@/lib/host-prices";
import { planHeadline, planUsd as usd } from "@/lib/plan-headline";
import { HostMatrix } from "../models/HostMatrix";
import { StatRow } from "../results/StatRow";
import { Reveal } from "../Reveal";
import { TopModels, TopModelsIntro } from "../results/TopModels";
import { Button, Card, cx, Field, NumberInput } from "../ui";
import { ActionRow } from "./ActionRow";
import { ExportBar } from "./ExportBar";
import { NextStep } from "./NextStep";
import { StepIndex } from "./StepIndex";
import { SCENARIO_LEVERS, scenarioOf, type Workspace } from "./state";
import { Waterfall } from "./Waterfall";

const SCENARIOS = [
  { id: "safe", title: "Keep my models", body: "Caching and batch only" },
  {
    id: "lowRisk",
    title: "Same provider",
    body: "A cheaper model, scored close",
  },
  {
    id: "needsTesting",
    title: "Open to anything",
    body: "Needs your own testing",
  },
] as const;

function Slider({
  label,
  value,
  min,
  max,
  step = 5,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format: (n: number) => string;
  onChange: (n: number) => void;
}) {
  return (
    <label className="block text-[15px]">
      <span className="flex justify-between gap-3">
        {label}
        <span className="num text-muted">{format(value)}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={format(value)}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 h-8 w-full cursor-pointer accent-[var(--accent)]"
      />
    </label>
  );
}

/** What to know about a line's model change, under it, so it is printed with the plan. */
function ModelChangeNotes({ plan, settings }: { plan: LinePlan; settings: PlanSettings }) {
  const notes = [
    breakEvenText(plan.line, plan.levers, settings),
    dataLocationNote(
      plan.line.modelId,
      plan.strategy.slices.map((s) => s.modelId),
    ),
  ];
  return notes.map(
    (text) =>
      text && (
        <span key={text} className="mt-1 block max-w-[52ch] text-sm font-normal text-muted">
          {text}
        </span>
      ),
  );
}

export function PlanStep({ ws, sharingEnabled }: { ws: Workspace; sharingEnabled: boolean }) {
  const { plan } = ws;
  if (!plan) {
    return (
      <div className="mx-auto max-w-xl py-12 text-center">
        <h2 className="font-display text-3xl">Add a workload first</h2>
        <p className="mt-3 text-muted">
          The plan needs at least one model, with its volume and prompt length.
        </p>
        <Button type="button" className="mt-6" onClick={() => ws.setTab("workload")}>
          Go to workload
        </Button>
      </div>
    );
  }

  const scenario = scenarioOf(plan.lines.map((l) => l.levers));
  const escalation = Math.max(0, ...plan.lines.map((l) => l.levers.escalationPct));
  // What each button switches on, redone calls and test results included.
  const pick = (id: keyof typeof SCENARIO_LEVERS) => ({
    ...SCENARIO_LEVERS[id],
    hitPct: 0,
    trimTokens: 0,
    escalationPct: escalation,
  });
  const buckets = SCENARIOS.map((s) => ({
    ...s,
    monthly: buildPlan(
      plan.lines.map((l) => ({ line: l.line, levers: { ...l.levers, ...pick(s.id) } })),
      ws.settings,
    ).plannedMicros,
  }));

  const bestMicros = Math.max(
    plan.savedMicros,
    ...buckets.map((b) => plan.currentMicros - b.monthly),
  );

  const headline = planHeadline(plan, bestMicros);

  const actions = rankActions(
    plan.lines.flatMap((l) => actionsFor(l.result, l.line, l.levers, ws.settings)),
  );
  const big = actions.filter((a) => a.aloneMicros < 0 || a.aloneMicros >= ws.minSavingUsd * 1e6);
  const small = actions.filter((a) => !big.includes(a));
  const changed = plan.lines.filter((l) => l.strategy.kind !== "keep").length;
  const rejected = plan.lines.filter((l) => l.rejected);
  const tested = plan.lines.filter(
    (l) => l.strategy.kind !== "keep" && l.levers.quality?.candidatePct !== undefined,
  ).length;
  const { whatIf } = ws;
  const scaled = Object.values(whatIf).some((v) => v !== 100);
  const setWhat = (patch: Partial<WhatIf>) => ws.setWhatIf({ ...whatIf, ...patch });
  const per = (n: number) =>
    n === 100 ? "as entered" : `${n > 100 ? "+" : "−"}${Math.abs(n - 100)}%`;

  const row = (a: (typeof actions)[number]) => {
    const l = plan.lines.find((x) => x.line.id === a.lineId)!;
    return (
      <ActionRow
        key={a.id}
        action={a}
        line={l.line}
        levers={l.levers}
        settings={ws.settings}
        rejected={l.rejected}
        showLine={plan.lines.length > 1}
        onQuality={(quality) => ws.setLever(a.lineId, { quality })}
        onToggle={(on) =>
          ws.setLever(
            a.lineId,
            a.lever === "model"
              ? { model: on ? a.on.model : { kind: "keep" }, escalationPct: escalation }
              : a.lever === "trim"
                ? { trimTokens: on ? a.on.trimTokens : 0 }
                : a.lever === "responseCache"
                  ? { hitPct: on ? a.on.hitPct : 0 }
                  : { [a.lever]: on },
          )
        }
      />
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="font-display text-4xl sm:text-5xl" aria-live="polite">
          {headline.title}
        </h2>
        <StatRow
          key={scenario}
          currentMicros={plan.currentMicros}
          plannedMicros={plan.plannedMicros}
        />
        <p className="mt-5 max-w-[70ch] text-lg text-muted">
          {plan.savedMicros > 0 && (
            <>
              That saves{" "}
              <strong className="num font-semibold text-save">
                {usd(plan.savedMicros)} a month
              </strong>
              .{" "}
            </>
          )}
          {headline.note && `${headline.note} `}
          {changed > 0 &&
            (tested === changed
              ? "The model changes passed your own tests."
              : `${changed === 1 ? "One workload changes" : `${changed} workloads change`} model. Those pass our eligibility rules, but quality isn’t tested yet.`)}
          {changed === 0 && plan.savedMicros > 0 && "Your models stay the same."}
        </p>
        {rejected.map((l) => (
          <p key={l.line.id} className="mt-2 font-medium text-danger">
            {l.line.label}: {l.rejected}. It stays on{" "}
            {findModel(DEFAULT_CATALOG, l.line.modelId).displayName}.
          </p>
        ))}
        {scaled && (
          <p className="mt-2 text-warn">
            These figures use your what-if settings, not the workload as entered.
          </p>
        )}
      </div>

      <div role="group" aria-label="How far to go" className="no-print grid gap-3 sm:grid-cols-3">
        {buckets.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={scenario === s.id}
            onClick={() => ws.setAll(pick(s.id))}
            className={cx(
              "lift flex items-center justify-between gap-3 rounded-control border bg-surface px-4 py-3 text-left sm:flex-col sm:items-start",
              scenario === s.id
                ? "border-accent ring-1 ring-accent"
                : "border-line hover:border-accent/60",
            )}
          >
            <span>
              <span className="block font-medium">{s.title}</span>
              <span className="block text-sm text-muted">{s.body}</span>
            </span>
            <span className="num font-display shrink-0 whitespace-nowrap text-2xl">
              {usd(s.monthly)}
              <span className="text-sm tracking-normal text-muted"> / mo</span>
            </span>
          </button>
        ))}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-2xl">What to do this week</h2>
          <p className="mt-1 text-[15px] text-muted">
            Best first, marked down for effort and uncertainty. Each saving is that change alone.
          </p>
          {big.length > 0 ? (
            <ul className="mt-3">{big.map(row)}</ul>
          ) : (
            <p className="mt-4 rounded-control bg-bg p-4">
              Nothing here saves ${ws.minSavingUsd} a month or more. Leaving it alone is a good
              answer.
            </p>
          )}
          {small.length > 0 && (
            <details className="mt-2 border-t border-line pt-2">
              <summary className="link min-h-11 cursor-pointer py-2.5 text-[15px]">
                {small.length} smaller {small.length === 1 ? "saving" : "savings"}
              </summary>
              <ul>{small.map(row)}</ul>
            </details>
          )}
          <div className="no-print mt-4 grid gap-4 border-t border-line pt-5 sm:grid-cols-[1fr_200px] sm:items-start">
            <p className="text-[15px]">
              Two more savings need a measurement first:{" "}
              <button type="button" className="link" onClick={() => ws.setTab("compress")}>
                shorter prompts
              </button>{" "}
              and a{" "}
              <button type="button" className="link" onClick={() => ws.setTab("cache")}>
                response cache
              </button>
              .
            </p>
            <Field label="Worth my time above" htmlFor="min-saving">
              <NumberInput
                id="min-saving"
                value={ws.minSavingUsd}
                suffix="$ a month"
                onChange={(n) => ws.setMinSavingUsd(Number.isFinite(n) ? n : 0)}
              />
            </Field>
          </div>
        </Card>

        <Card className="no-print p-5 sm:p-6 lg:sticky lg:top-24">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-2xl">What if</h2>
            {scaled && (
              <button
                type="button"
                className="link text-sm"
                onClick={() => ws.setWhatIf(NO_WHAT_IF)}
              >
                Reset
              </button>
            )}
          </div>
          {/* Stays in sight while you flip the switches beside it. */}
          <p className="num mt-1 text-[15px] text-muted">
            This plan: <strong className="font-semibold text-ink">{usd(plan.plannedMicros)}</strong>{" "}
            a month, {usd(plan.currentMicros)} today
          </p>
          <div className="mt-4 flex flex-col gap-3">
            <Slider
              label="Volume"
              value={whatIf.volumePct}
              min={10}
              max={400}
              step={10}
              format={per}
              onChange={(n) => setWhat({ volumePct: n })}
            />
            <Slider
              label="Prompt length"
              value={whatIf.inputPct}
              min={25}
              max={300}
              format={per}
              onChange={(n) => setWhat({ inputPct: n })}
            />
            <Slider
              label="Answer length"
              value={whatIf.outputPct}
              min={25}
              max={300}
              format={per}
              onChange={(n) => setWhat({ outputPct: n })}
            />
            {changed > 0 && (
              <div>
                <Slider
                  label={REDO_LABEL}
                  value={escalation}
                  min={0}
                  max={100}
                  step={1}
                  format={(n) => `${n}%`}
                  onChange={(n) => ws.setAll({ escalationPct: n })}
                />
                <p className="mt-1 text-sm text-muted">
                  Malformed JSON, schema failures, low-confidence answers sent to a stronger model.
                  Measure it on a sample of your own traffic; 0% means none are redone.
                </p>
              </div>
            )}
          </div>
        </Card>
      </div>

      <Reveal>
        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-2xl">How it adds up</h2>
          <p className="mt-1 max-w-[75ch] text-[15px] text-muted">
            Applied in this order, each on what the last one left. That is why a saving here can be
            smaller than on its own. The Meterline line is an assumption, never part of your saving.
          </p>
          <div className="mt-4 grid gap-10 lg:grid-cols-[170px_minmax(0,1fr)]">
            <StepIndex />
            <Waterfall plan={plan} numbered />
          </div>
        </Card>
      </Reveal>

      {sharingEnabled && (
        <Reveal className="flex flex-col gap-6">
          <NextStep plan={plan} bestMicros={bestMicros} lines={ws.lines} />
        </Reveal>
      )}

      <Reveal>
        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-2xl">By workload</h2>
          <div className="mt-3 relative overflow-x-auto">
            <table className="num w-full min-w-[720px] text-[15px]">
              <caption className="sr-only">Today and planned cost for each workload</caption>
              <thead className="border-b border-line text-left text-sm text-muted">
                <tr>
                  {[
                    "Workload",
                    "Today",
                    "With this plan",
                    "Saves",
                    "Cost per 1,000 requests",
                    "Per good answer",
                  ].map((h, i) => (
                    <th
                      key={h}
                      scope="col"
                      className={cx("py-2 pl-4 font-medium first:pl-0", i > 0 && "text-right")}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {plan.lines.map((l) => {
                  const saved = l.currentMicros - l.plannedMicros;
                  return (
                    <tr key={l.line.id} className="border-b border-line/70 align-top last:border-0">
                      <th scope="row" className="py-3 text-left font-medium">
                        {l.line.label}
                        <span className="block text-sm font-normal text-muted">
                          {findModel(DEFAULT_CATALOG, l.line.modelId).displayName}
                          {l.strategy.kind !== "keep" &&
                            ` → ${l.strategy.slices
                              .map((s) =>
                                l.strategy.kind === "route"
                                  ? `${Math.round(s.share * 100)}% ${findModel(DEFAULT_CATALOG, s.modelId).displayName}`
                                  : findModel(DEFAULT_CATALOG, s.modelId).displayName,
                              )
                              .join(" + ")}`}
                        </span>
                        <ModelChangeNotes plan={l} settings={ws.settings} />
                        {l.result.warnings.map((w) => (
                          <span
                            key={w}
                            className="mt-1 block max-w-[52ch] text-sm font-normal text-warn"
                          >
                            {w}
                          </span>
                        ))}
                      </th>
                      <td className="py-3 pl-4 text-right">
                        {formatUsd(l.currentMicros, { cents: true })}
                      </td>
                      <td className="py-3 pl-4 text-right">
                        {formatUsd(l.plannedMicros, { cents: true })}
                      </td>
                      <td
                        className={cx(
                          "py-3 pl-4 text-right",
                          saved > 0 && "text-save",
                          saved < 0 && "text-danger",
                        )}
                      >
                        {formatUsd(saved, { cents: true })}
                      </td>
                      <td className="py-3 pl-4 text-right">
                        {formatUsd((l.plannedMicros / l.line.requestsPerMonth) * 1000, {
                          cents: true,
                        })}
                      </td>
                      <td className="py-3 pl-4 text-right text-muted">
                        {l.costPerSuccess?.planned !== undefined
                          ? `$${(l.costPerSuccess.planned / 1e6).toPrecision(3)}`
                          : "Not tested"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </Reveal>

      <Reveal>
        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-2xl">Three cheapest models for each workload</h2>
          <TopModelsIntro />
          <TopModels lines={plan.lines.map((l) => l.result)} />
          {HOST_MODELS.map((m) => {
            const mine = plan.lines.filter((l) => l.line.modelId === m.modelId).map((l) => l.line);
            return (
              mine.length > 0 && (
                <div key={m.modelId} className="mt-8 border-t border-line pt-6">
                  <h3 className="font-display mb-3 text-xl">
                    You use {m.name}. Other hosts sell it too
                  </h3>
                  <HostMatrix model={m} lines={mine} workload="Your workload" />
                </div>
              )
            );
          })}
        </Card>
      </Reveal>

      <Reveal>
        <ExportBar
          plan={plan}
          settings={ws.settings}
          lines={ws.lines}
          sharingEnabled={sharingEnabled}
        />
      </Reveal>
    </div>
  );
}
