"use client";

import { useEffect, useMemo, useState } from "react";
import llmiser from "@/data/benchmarks/llmiser.json";
import llmlingua from "@/data/benchmarks/llmlingua.json";
import { buildPlan, NO_CHANGES } from "@/engine/plan";
import { ALL_RULES, trimText, type TrimRules } from "@/lib/trim-text";
import { formatDate } from "@/lib/format";
import { Button, Card, cx } from "../ui";
import type { Workspace } from "../workspace/state";
import { ApplyCard, LabHead, Receipt } from "./shared";

const SAMPLE = `# Support assistant

Please note that customers may return any unused item within 45 days of delivery.
Refunds are processed within 6 business days in order to keep our promise.
Do not make something up if you are unsure.

## Reminders

Please make sure that you greet the customer warmly.
Please note that customers may return any unused item within 45 days of delivery.
Refunds are processed within 6 business days in order to keep our promise.



Orders above $80 ship for free at all times.`;

const MAX_CHARS = 400_000;
const RULES: { key: keyof TrimRules; label: string }[] = [
  { key: "repeats", label: "Repeated lines" },
  { key: "padding", label: "Padding words" },
  { key: "whitespace", label: "Extra whitespace" },
];

type Count = (s: string) => number;

/** The tokenizer is about 2 MB, so it loads only when this lab opens. */
function useTokenizer(): Count | null {
  const [count, setCount] = useState<Count | null>(null);
  useEffect(() => {
    let live = true;
    void import("gpt-tokenizer/encoding/o200k_base").then((m) => {
      if (live) setCount(() => (s: string) => m.countTokens(s));
    });
    return () => {
      live = false;
    };
  }, []);
  return count;
}

const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);
const int = (n: number) => n.toLocaleString("en-US");

export function CompressionLab({ ws }: { ws: Workspace }) {
  const [text, setText] = useState("");
  const [rules, setRules] = useState(ALL_RULES);
  const [error, setError] = useState<string | null>(null);
  const [lineId, setLineId] = useState(ws.lines[0]?.id ?? "");
  const [applied, setApplied] = useState(false);
  const count = useTokenizer();

  const trimmed = useMemo(() => trimText(text, rules), [text, rules]);
  const before = count ? count(text) : 0;
  const after = count ? count(trimmed.text) : 0;
  const removed = Math.max(0, before - after);
  const line = ws.lines.find((l) => l.id === lineId) ?? ws.lines[0];
  const plan = line ? buildPlan([{ line, levers: { ...NO_CHANGES, trimTokens: removed } }]) : null;

  async function readFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_CHARS) return setError("That file is over 400 KB. Try one document.");
    setError(null);
    setText(await file.text());
    setApplied(false);
  }

  return (
    <div className="flex flex-col gap-8">
      <LabHead title="Send fewer tokens for the same answer">
        Paste a prompt or document. We remove only what carries no information, and show every line
        we touch. Your text stays in this browser.
      </LabHead>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="p-5 sm:p-6">
          <label htmlFor="lab-text" className="font-medium">
            Your prompt or document
          </label>
          <textarea
            id="lab-text"
            rows={8}
            value={text}
            maxLength={MAX_CHARS}
            onChange={(e) => {
              setText(e.target.value);
              setApplied(false);
            }}
            placeholder="Paste your system prompt, a document, or the context you send with each request."
            className="mt-2 w-full resize-y rounded-control border border-line bg-surface px-3 py-2.5 text-[15px] placeholder:text-muted/80"
          />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="inline-flex min-h-11 cursor-pointer items-center rounded-control border border-line px-4 font-medium focus-within:outline-2 focus-within:outline-[var(--focus)] hover:bg-bg">
              Open a .txt or .md
              <input
                type="file"
                accept=".txt,.md,.markdown"
                className="sr-only"
                onChange={(e) => {
                  void readFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            <Button type="button" variant="ghost" onClick={() => setText(SAMPLE)}>
              Try a sample
            </Button>
          </div>
          {error && (
            <p role="alert" className="mt-2 text-danger">
              {error}
            </p>
          )}

          {text.trim() && (
            <>
              <fieldset className="mt-5 flex flex-wrap gap-x-5">
                <legend className="font-medium">Remove</legend>
                {RULES.map((r) => (
                  <label key={r.key} className="flex min-h-11 items-center gap-2 text-[15px]">
                    <input
                      type="checkbox"
                      checked={rules[r.key]}
                      onChange={(e) => setRules({ ...rules, [r.key]: e.target.checked })}
                      className="size-5 accent-[var(--accent)]"
                    />
                    {r.label}
                  </label>
                ))}
              </fieldset>
              <p className="num mt-3 text-lg" aria-live="polite">
                {count ? (
                  <>
                    <strong className="font-semibold">{int(before)}</strong> tokens down to{" "}
                    <strong className="font-semibold">{int(after)}</strong>
                    {removed > 0 && ` (${pct(removed, before)}% less)`}
                  </>
                ) : (
                  "Counting tokens…"
                )}
              </p>
              <p className="text-sm text-muted">
                Counted with OpenAI’s o200k tokenizer. Other providers’ counts differ.
              </p>
              <ol
                className="mt-4 max-h-96 overflow-auto rounded-control border border-line font-mono text-[13px] leading-6"
                tabIndex={0}
                aria-label="What changed, line by line"
              >
                {trimmed.lines.slice(0, 600).map((l, i) => {
                  const changed = l.after !== l.before;
                  if (!changed)
                    return (
                      <li key={i} className="px-3 whitespace-pre-wrap text-ink/75">
                        {l.before || "\u00a0"}
                      </li>
                    );
                  return (
                    <li key={i} className="whitespace-pre-wrap">
                      <del className="block bg-[#fbeae6] px-3 text-danger no-underline">
                        <span aria-hidden>− </span>
                        <span className="sr-only">Removed: </span>
                        {l.before || "(blank line)"}
                      </del>
                      {l.after !== null && l.after !== "" && (
                        <ins className="block bg-accent-soft px-3 text-ink no-underline">
                          <span aria-hidden>+ </span>
                          <span className="sr-only">Now: </span>
                          {l.after}
                        </ins>
                      )}
                    </li>
                  );
                })}
              </ol>
              <Button
                type="button"
                variant="secondary"
                className="mt-4"
                onClick={() => navigator.clipboard.writeText(trimmed.text).catch(() => {})}
              >
                Copy the shorter version
              </Button>
            </>
          )}
        </Card>
        <ApplyCard
          lines={ws.lines}
          lineId={line?.id ?? ""}
          onLine={(id) => {
            setLineId(id);
            setApplied(false);
          }}
          savedMicros={plan?.savedMicros ?? 0}
          detail={
            removed > 0
              ? `${int(removed)} fewer tokens on every request, with nothing else changed.`
              : "Paste some text to see what it’s worth."
          }
          disabled={removed === 0}
          applyLabel={applied ? "Added to the plan" : "Add to the plan"}
          onApply={() => {
            if (!line) return;
            ws.setLever(line.id, { trimTokens: Math.min(removed, line.avgInputTokens - 1) });
            setApplied(true);
          }}
          onGoToWorkload={() => ws.setTab("workload")}
        />
      </div>

      <LinguaReceipt />
      <LlmiserReceipt />
    </div>
  );
}

function LinguaReceipt() {
  const runs = llmlingua.runs.map((r) => {
    const sum = (f: (t: (typeof r.tasks)[number]) => number) =>
      r.tasks.reduce((s, t) => s + f(t), 0);
    return {
      ...r,
      before: sum((t) => t.tokensBefore),
      after: sum((t) => t.tokensAfter),
      facts: sum((t) => t.facts),
      kept: sum((t) => t.facts - t.lost.length),
      neg: sum((t) => t.negations),
      negKept: sum((t) => t.negationsKept),
    };
  });
  const order = [0, 4, 1, 2, 3];
  const [pick, setPick] = useState(1);
  const [task, setTask] = useState(0);
  const run = runs[pick];
  const t = run.tasks[task];
  return (
    <Card className="p-5 sm:p-6">
      <h3 className="font-display text-2xl">Going further with LLMLingua-2</h3>
      <p className="mt-2 max-w-[70ch] text-muted">
        LLMLingua drops the words a small model finds least important. We ran it on six made-up
        prompts and checked what survived. Every fact made it at 65% length, yet “do not make
        something up” became “make something up”. Telling it to keep negations fixed that.
      </p>
      <div className="mt-5 relative overflow-x-auto">
        <table className="num w-full min-w-[620px] text-[15px]">
          <caption className="sr-only">LLMLingua-2 results by target length</caption>
          <thead className="border-b border-line text-left text-sm text-muted">
            <tr>
              {["Target length", "Tokens", "Facts kept", "“Not”s kept", ""].map((h, i) => (
                <th key={i} scope="col" className="py-2 pr-4 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {order.map((i) => {
              const r = runs[i];
              const bad = (a: number, b: number) => (a < b ? "text-danger" : "");
              return (
                <tr key={i} className="border-b border-line/70 last:border-0">
                  <th scope="row" className="py-2 pr-4 text-left font-medium">
                    {r.targetRate * 100}%{r.keepNegations && ", negations kept"}
                  </th>
                  <td className="py-2 pr-4">
                    {int(r.before)} → {int(r.after)}
                  </td>
                  <td className={cx("py-2 pr-4", bad(r.kept, r.facts))}>
                    {r.kept} of {r.facts}
                  </td>
                  <td className={cx("py-2 pr-4", bad(r.negKept, r.neg))}>
                    {r.negKept} of {r.neg}
                  </td>
                  <td className="py-1 text-right">
                    <button
                      type="button"
                      aria-pressed={pick === i}
                      onClick={() => setPick(i)}
                      className="link min-h-11 px-2 aria-pressed:text-ink aria-pressed:no-underline"
                    >
                      {pick === i ? "Shown below" : "See text"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Prompt">
        {run.tasks.map((x, i) => (
          <button
            key={x.id}
            type="button"
            aria-pressed={task === i}
            onClick={() => setTask(i)}
            className="min-h-11 rounded-control border border-line px-3 text-sm capitalize aria-pressed:border-accent aria-pressed:bg-accent-soft"
          >
            {x.id.replace(/-/g, " ")}
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-4 text-[15px] md:grid-cols-2">
        <div className="rounded-control bg-bg p-4">
          <p className="num mb-2 text-sm text-muted">Before: {t.tokensBefore} tokens</p>
          <p>{t.original}</p>
        </div>
        <div className="rounded-control bg-accent-soft p-4">
          <p className="num mb-2 text-sm text-muted">After: {t.tokensAfter} tokens</p>
          <p>{t.compressed}</p>
          {t.lost.length > 0 && (
            <p className="mt-3 font-medium text-danger">Lost: {t.lost.join(", ")}</p>
          )}
        </div>
      </div>
      <Receipt
        tool={llmlingua.tool}
        version={llmlingua.version}
        ranOn={formatDate(llmlingua.ranOn)}
        machine={llmlingua.machine}
        command={llmlingua.command}
        note={`Model ${llmlingua.model}. Facts and negations are checked by exact text match. We did not measure answer quality, so test on your own task.`}
      />
    </Card>
  );
}

function LlmiserReceipt() {
  return (
    <Card className="p-5 sm:p-6">
      <h3 className="font-display text-2xl">Files: convert before you send, with LLMiser</h3>
      <p className="mt-2 max-w-[70ch] text-muted">
        LLMiser turns documents into Markdown on your machine. One made-up safety guide, three
        formats: Word and web pages kept their headings and tables. The PDF kept every fact but lost
        its structure, so check tables by hand.
      </p>
      <div className="mt-5 relative overflow-x-auto">
        <table className="num w-full min-w-[560px] text-[15px]">
          <caption className="sr-only">LLMiser results by file type</caption>
          <thead className="border-b border-line text-left text-sm text-muted">
            <tr>
              {["File", "Raw markup", "As Markdown", "Headings", "Table rows", "Facts"].map((h) => (
                <th key={h} scope="col" className="py-2 pr-4 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {llmiser.documents.map((d) => (
              <tr key={d.name} className="border-b border-line/70 last:border-0">
                <th scope="row" className="py-2 pr-4 text-left font-medium">
                  {d.name}
                </th>
                <td className="py-2 pr-4">
                  {d.tokensMarkup === null ? "Not text" : `${int(d.tokensMarkup)} tokens`}
                </td>
                <td className="py-2 pr-4">{int(d.tokensMarkdown)} tokens</td>
                <td className={cx("py-2 pr-4", d.headingsKept < d.headings && "text-danger")}>
                  {d.headingsKept} of {d.headings}
                </td>
                <td className={cx("py-2 pr-4", d.tableRowsKept < d.tableRows && "text-danger")}>
                  {d.tableRowsKept} of {d.tableRows}
                </td>
                <td className="py-2 pr-4">
                  {d.facts - d.factsLost.length} of {d.facts}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Receipt
        tool={llmiser.tool}
        version={`commit ${llmiser.version}`}
        ranOn={formatDate(llmiser.ranOn)}
        machine={llmiser.machine}
        command={llmiser.command}
        note={`Licence: ${llmiser.license}. “Raw markup” is what you’d pay to send the file’s own XML or HTML; if you already send plain text, Markdown costs a little more, not less.`}
      />
    </Card>
  );
}
