"use client";

import { useMemo, useState } from "react";
import gptcache from "@/data/benchmarks/gptcache.json";
import { formatUsd } from "@/engine/money";
import { breakEvenHitPct, buildPlan, NO_CHANGES } from "@/engine/plan";
import { exactCache, readRequests } from "@/lib/exact-cache";
import { formatDate } from "@/lib/format";
import { Button, Card, cx, Field, PercentInput, TextInput } from "../ui";
import type { Workspace } from "../workspace/state";
import { ApplyCard, LabHead, Receipt } from "./shared";

const SAMPLE = gptcache.questions.map((q) => q.text).join("\n");
const MAX_FILE = 10 * 1024 * 1024;

function DollarInput({
  id,
  value,
  onChange,
}: {
  id: string;
  value: number;
  onChange: (n: number) => void;
}) {
  const [text, setText] = useState(String(value));
  const bad = text.trim() !== "" && !(Number(text) >= 0);
  return (
    <TextInput
      id={id}
      inputMode="decimal"
      value={text}
      invalid={bad}
      onChange={(e) => {
        setText(e.target.value);
        const n = Number(e.target.value);
        if (Number.isFinite(n) && n >= 0) onChange(n);
      }}
    />
  );
}

export function CacheLab({ ws }: { ws: Workspace }) {
  const [text, setText] = useState("");
  const [rules, setRules] = useState({ ignoreCase: true, ignorePunctuation: true });
  const [personal, setPersonal] = useState(true);
  const [lineId, setLineId] = useState(ws.lines[0]?.id ?? "");
  const line = ws.lines.find((l) => l.id === lineId) ?? ws.lines[0];
  const [manual, setManual] = useState<number | null>(null);
  const [applied, setApplied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requests = useMemo(() => readRequests(text), [text]);
  const measured = useMemo(() => exactCache(requests, rules), [requests, rules]);
  const hitPct = Math.min(95, manual ?? Math.round(measured.hitPct));
  const plan = line ? buildPlan([{ line, levers: { ...NO_CHANGES, hitPct } }], ws.settings) : null;
  const breakEven = line ? breakEvenHitPct(line, ws.settings) : null;
  const touch = () => setApplied(false);

  async function readFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_FILE) return setError("That file is over 10 MB. Try a day of traffic.");
    setError(null);
    setManual(null);
    setText(await file.text());
  }

  return (
    <div className="flex flex-col gap-8">
      <LabHead title="Answer repeat questions once">
        A response cache returns a stored answer instead of calling the model. Paste a day of
        questions to see how many are true repeats. They stay in this browser.
      </LabHead>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="p-5 sm:p-6">
          <label htmlFor="cache-text" className="font-medium">
            Questions, one per line
          </label>
          <textarea
            id="cache-text"
            rows={7}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setManual(null);
              touch();
            }}
            placeholder={"How do I reset my password?\nWhere is my order?"}
            className="mt-2 w-full resize-y rounded-control border border-line bg-surface px-3 py-2.5 text-[15px] placeholder:text-muted/80"
          />
          <p className="mt-1 text-sm text-muted">
            Or a CSV with a “question” column. Add “model”, “prompt_version” or “tenant” columns and
            answers are never shared across them.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="inline-flex min-h-11 cursor-pointer items-center rounded-control border border-line px-4 font-medium focus-within:outline-2 focus-within:outline-[var(--focus)] hover:bg-bg">
              Open a file
              <input
                type="file"
                accept=".txt,.csv"
                className="sr-only"
                onChange={(e) => {
                  void readFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setText(SAMPLE);
                setManual(null);
                touch();
              }}
            >
              Try 50 sample questions
            </Button>
          </div>
          {error && (
            <p role="alert" className="mt-2 text-danger">
              {error}
            </p>
          )}
          {requests.length > 0 && (
            <>
              <div className="mt-4 flex flex-wrap gap-x-5">
                {(
                  [
                    ["ignoreCase", "Ignore capitals"],
                    ["ignorePunctuation", "Ignore punctuation"],
                  ] as const
                ).map(([k, label]) => (
                  <label key={k} className="flex min-h-11 items-center gap-2 text-[15px]">
                    <input
                      type="checkbox"
                      checked={rules[k]}
                      onChange={(e) => {
                        setRules({ ...rules, [k]: e.target.checked });
                        touch();
                      }}
                      className="size-5 accent-[var(--accent)]"
                    />
                    {label}
                  </label>
                ))}
              </div>
              <p className="num mt-2 text-lg" aria-live="polite">
                <strong className="font-semibold">
                  {measured.hits.toLocaleString("en-US")} of{" "}
                  {measured.total.toLocaleString("en-US")}
                </strong>{" "}
                could be answered from the cache ({measured.hitPct.toFixed(1)}%)
              </p>
              {measured.top.length > 0 && (
                <ul className="mt-2 text-[15px] text-muted">
                  {measured.top.map((t) => (
                    <li
                      key={t.text}
                      className="flex justify-between gap-4 border-b border-line/70 py-1.5 last:border-0"
                    >
                      <span className="truncate">{t.text}</span>
                      <span className="num shrink-0">asked {t.count}×</span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          <div className="mt-6 grid gap-5 border-t border-line pt-5 sm:grid-cols-2">
            <Field
              label="Hit rate to plan with"
              htmlFor="cache-hit"
              helper={
                breakEven === null
                  ? "At these running costs the cache never pays for itself."
                  : breakEven === 0
                    ? "Add running costs to see when it pays for itself."
                    : `Pays for itself above ${breakEven.toFixed(1)}%.`
              }
            >
              <PercentInput
                id="cache-hit"
                label="Hit rate to plan with"
                value={hitPct}
                max={95}
                onChange={(n) => {
                  setManual(n);
                  touch();
                }}
              />
            </Field>
            <Field label="Hosting, $ a month" htmlFor="cache-fixed">
              <DollarInput
                id="cache-fixed"
                value={ws.settings.cacheFixedUsd}
                onChange={(n) => ws.setSettings({ ...ws.settings, cacheFixedUsd: n })}
              />
            </Field>
            <Field
              label="Lookups, $ per 1,000"
              htmlFor="cache-lookup"
              helper="Embedding cost. Zero for exact matches."
            >
              <DollarInput
                id="cache-lookup"
                value={ws.settings.lookupUsdPer1k}
                onChange={(n) => ws.setSettings({ ...ws.settings, lookupUsdPer1k: n })}
              />
            </Field>
          </div>
        </Card>
        <div className="flex flex-col gap-4">
          <ApplyCard
            lines={ws.lines}
            lineId={line?.id ?? ""}
            onLine={(id) => {
              setLineId(id);
              touch();
            }}
            savedMicros={plan?.savedMicros ?? 0}
            detail={
              hitPct > 0
                ? `${hitPct}% of requests answered from the cache, running costs included.`
                : "Paste questions or set a hit rate."
            }
            disabled={hitPct === 0 || personal}
            applyLabel={applied ? "Added to the plan" : "Add to the plan"}
            onApply={() => {
              if (line) ws.setLever(line.id, { hitPct });
              setApplied(true);
            }}
            onGoToWorkload={() => ws.setTab("workload")}
          />
          <label className="flex items-start gap-3 px-1 text-[15px]">
            <input
              type="checkbox"
              checked={!personal}
              onChange={(e) => {
                setPersonal(!e.target.checked);
                touch();
              }}
              className="mt-0.5 size-5 shrink-0 accent-[var(--accent)]"
            />
            <span>
              Answers don’t depend on who’s asking or on changing data. Without this, a cache can
              show one customer another’s answer.
            </span>
          </label>
        </div>
      </div>

      <Sweep monthly={line ? buildPlan([{ line, levers: NO_CHANGES }]).currentMicros : 0} />
    </div>
  );
}

/** Recorded GPTCache runs: what a looser match gains, and how often it is wrong. */
function Sweep({ monthly }: { monthly: number }) {
  const [at, setAt] = useState(2);
  const run = gptcache.sweep[at];
  const total = gptcache.questions.length;
  const wrong = run.outcomes.flatMap((o, i) =>
    o.startsWith("false:")
      ? [{ q: gptcache.questions[i].text, got: o.slice(6), want: gptcache.questions[i].intent }]
      : [],
  );
  const words = (s: string) => s.replace(/-/g, " ");
  return (
    <Card className="p-5 sm:p-6">
      <h3 className="font-display text-2xl">Similar isn’t the same: GPTCache, measured</h3>
      <p className="mt-2 max-w-[70ch] text-muted">
        GPTCache also matches questions that are worded alike. We replayed 50 labelled questions at
        seven settings. At 0.8, 9 of its 31 hits gave the wrong answer. At 0.95 it answered 13, all
        correct. Exact matching alone catches {gptcache.exactHits}.
      </p>
      <div
        className="mt-6 flex items-end gap-2 sm:gap-4"
        role="group"
        aria-label="Similarity threshold"
      >
        {gptcache.sweep.map((s, i) => {
          const good = s.hits - s.falseHits;
          const h = (n: number) => `${(n / total) * 240}px`;
          return (
            <button
              key={s.threshold}
              type="button"
              aria-pressed={at === i}
              aria-label={`Threshold ${s.threshold}: ${good} correct hits, ${s.falseHits} wrong`}
              onClick={() => setAt(i)}
              className="group flex min-w-0 flex-1 flex-col items-center rounded-control pt-2 pb-1 hover:bg-bg aria-pressed:bg-accent-soft"
            >
              <span className="num text-sm text-danger">
                {s.falseHits > 0 ? `${s.falseHits} wrong` : "\u00a0"}
              </span>
              <span className="mt-1 flex w-7 flex-col gap-0.5 sm:w-10">
                {s.falseHits > 0 && (
                  <span className="rounded-t bg-danger" style={{ height: h(s.falseHits) }} />
                )}
                <span
                  className={cx("bg-accent", s.falseHits === 0 && "rounded-t")}
                  style={{ height: h(good) }}
                />
              </span>
              <span className="num mt-1 text-sm">{good} right</span>
              <span className="num mt-1 w-full border-t border-line pt-1 text-sm text-muted">
                {s.threshold}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-center text-sm text-muted">Similarity needed for a match</p>
      <div className="mt-5" aria-live="polite">
        <p className="font-medium">
          At {run.threshold}: {run.hits} of {total} answered, {run.falseHits} wrongly. Lookups took{" "}
          {Math.round(run.lookupMsP50)} ms.
          {monthly > 0 && run.falseHits > 0 && (
            <span className="font-normal text-muted">
              {" "}
              On your workload that mix would save about {formatUsd((monthly * run.hits) / total)} a
              month and be wrong {Math.round((run.falseHits / total) * 100)}% of the time.
            </span>
          )}
        </p>
        {wrong.length > 0 && (
          <ul className="mt-2 text-[15px]">
            {wrong.slice(0, 4).map((w) => (
              <li key={w.q} className="border-t border-line/70 py-2 first:border-0">
                “{w.q}” got the answer for <span className="text-danger">{words(w.got)}</span>, not{" "}
                {words(w.want)}.
              </li>
            ))}
          </ul>
        )}
      </div>
      <Receipt
        tool={gptcache.tool}
        version={gptcache.version}
        ranOn={formatDate(gptcache.ranOn)}
        machine={gptcache.machine}
        command={gptcache.command}
        note={`Embeddings: ${gptcache.model}. Store: ${gptcache.store}. The questions are made up and include near-misses on purpose, so real traffic will differ.`}
      />
    </Card>
  );
}
