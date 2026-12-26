"use client";

import { Check, ChevronDown, Copy } from "lucide-react";
import { useId, useState } from "react";
import { formatUsd } from "@/engine/money";
import type { LineLevers, PlanSettings, QualityEvidence } from "@/engine/plan";
import type { WorkloadLine } from "@/engine/types";
import { type Action, detailFor, type Risk } from "@/lib/actions";
import { dataLocationNote } from "@/lib/data-location";
import { cx, Field, NumberInput, PercentInput } from "../ui";

const RISK: Record<Risk, { label: string; className: string }> = {
  safe: { label: "Same model", className: "bg-accent-soft text-accent" },
  validate: { label: "Check first", className: "bg-gold-soft text-warn" },
  experimental: { label: "Experiment", className: "bg-gold-soft text-warn" },
};
const EFFORT = { 1: "a setting", 2: "an afternoon", 3: "a small project" };
const EVIDENCE = {
  estimated: "Estimated from list prices",
  replay: "Measured on a replay",
  validated: "Checked with your test results",
};

export function Switch({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className="flex size-11 shrink-0 items-center justify-center"
    >
      <span
        className={cx(
          "flex h-6 w-10 items-center rounded-full p-0.5 transition-colors",
          on ? "bg-accent" : "bg-[#9fb0c6]",
        )}
      >
        <span
          className={cx("size-5 rounded-full bg-white transition-transform", on && "translate-x-4")}
        />
      </span>
    </button>
  );
}

export function CopyCode({ code, file }: { code: string; file: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="overflow-hidden rounded-control border border-line bg-bg">
      <div className="flex items-center justify-between border-b border-line pl-4 text-sm text-muted">
        {file}
        <button
          type="button"
          className="flex min-h-11 items-center gap-1.5 px-4 font-medium text-accent"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              window.prompt("Copy this", code);
            }
          }}
        >
          {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
          <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className="relative overflow-x-auto p-4 font-mono text-[13px] leading-5" tabIndex={0}>
        {code}
      </pre>
    </div>
  );
}

/** The user's own pass rates. A model below their bar is dropped from the plan. */
function QualityForm({
  value,
  onChange,
}: {
  value: QualityEvidence | undefined;
  onChange: (q: QualityEvidence | undefined) => void;
}) {
  const id = useId();
  const q = value ?? { requiredPct: 95 };
  const set = (patch: Partial<QualityEvidence>) => onChange({ ...q, ...patch });
  const optional = (n: number) => (Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : undefined);
  return (
    <div className="rounded-control border border-line p-4">
      <h4 className="font-medium">Your test results</h4>
      <p className="mt-1 text-sm text-muted">
        Enter pass rates from your own evaluation. Below your bar, the model is dropped from the
        plan.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Pass rate you need" htmlFor={`${id}-r`}>
          <PercentInput
            id={`${id}-r`}
            label="Pass rate you need"
            value={q.requiredPct}
            onChange={(n) => set({ requiredPct: n })}
          />
        </Field>
        <Field label="New model’s pass rate" htmlFor={`${id}-c`}>
          <NumberInput
            id={`${id}-c`}
            value={q.candidatePct ?? NaN}
            suffix="% passed"
            onChange={(n) => set({ candidatePct: optional(n) })}
          />
        </Field>
        <Field label="Today’s pass rate" htmlFor={`${id}-t`}>
          <NumberInput
            id={`${id}-t`}
            value={q.currentPct ?? NaN}
            suffix="% passed"
            onChange={(n) => set({ currentPct: optional(n) })}
          />
        </Field>
        <Field label="Requests tested" htmlFor={`${id}-n`}>
          <NumberInput
            id={`${id}-n`}
            value={q.sampleSize ?? NaN}
            onChange={(n) => set({ sampleSize: Number.isFinite(n) ? n : undefined })}
          />
        </Field>
      </div>
      {q.sampleSize !== undefined && q.sampleSize < 100 && (
        <p className="mt-3 text-sm text-warn">
          Under 100 requests, a few lucky answers can move the pass rate by several points.
        </p>
      )}
      {value && (
        <button type="button" className="link mt-3 text-sm" onClick={() => onChange(undefined)}>
          Remove these results
        </button>
      )}
    </div>
  );
}

const List = ({ title, items }: { title: string; items: string[] }) => (
  <div>
    <h4 className="font-medium">{title}</h4>
    <ul className="mt-1.5 flex list-disc flex-col gap-1.5 pl-5 text-ink/80">
      {items.map((i) => (
        <li key={i}>{i}</li>
      ))}
    </ul>
  </div>
);

export function ActionRow({
  action,
  line,
  levers,
  settings,
  rejected,
  showLine,
  onToggle,
  onQuality,
}: {
  action: Action;
  line: WorkloadLine;
  levers: LineLevers;
  settings: PlanSettings;
  rejected?: string;
  showLine: boolean;
  onToggle: (on: boolean) => void;
  onQuality: (q: QualityEvidence | undefined) => void;
}) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  const loss = action.aloneMicros < 0;
  const risk = RISK[action.risk];
  const moved = action.targetId ? dataLocationNote(line.modelId, [action.targetId]) : null;
  const detail = open ? detailFor(action, line, levers, settings) : null;
  return (
    <li className="border-t border-line first:border-t-0">
      <div className="flex items-start gap-1 py-3 pr-1 sm:gap-2">
        <Switch on={action.active} onChange={onToggle} label={`Include: ${action.title}`} />
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((o) => !o)}
          className="flex min-w-0 flex-1 items-start gap-3 py-2 text-left"
        >
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{action.title}</span>
            <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
              <span className={cx("rounded-full px-2 py-px font-medium", risk.className)}>
                {risk.label}
              </span>
              {showLine && <span>{action.lineLabel}</span>}
              <span>Takes {EFFORT[action.effort]}</span>
            </span>
            {moved && <span className="mt-1.5 block text-sm text-ink/80">{moved}</span>}
            {action.active && rejected && action.lever === "model" && (
              <span className="mt-1.5 block text-sm font-medium text-danger">{rejected}</span>
            )}
          </span>
          <span className="num shrink-0 text-right">
            <span className={cx("block font-medium", loss ? "text-danger" : "text-save")}>
              {loss ? "+" : "−"}
              {formatUsd(Math.abs(action.aloneMicros))}
            </span>
            <span className="block text-sm text-muted">a month</span>
          </span>
          <ChevronDown
            aria-hidden
            size={18}
            className={cx("mt-0.5 shrink-0 text-muted transition-transform", open && "rotate-180")}
          />
        </button>
      </div>
      {detail && (
        <div id={bodyId} className="flex flex-col gap-5 pb-6 pl-1 pr-1 text-[15px] sm:pl-13">
          <List title="The maths" items={detail.math} />
          <List title="What we assume" items={detail.assumptions} />
          <List title="How to check it" items={detail.test} />
          {action.lever === "model" && <QualityForm value={levers.quality} onChange={onQuality} />}
          <CopyCode {...detail.recipe} />
          <p className="text-sm text-muted">{EVIDENCE[action.evidence]}.</p>
        </div>
      )}
    </li>
  );
}
