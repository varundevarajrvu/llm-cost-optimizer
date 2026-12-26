"use client";

import { useId } from "react";
import { formatUsd } from "@/engine/money";
import type { WorkloadLine } from "@/engine/types";
import { Button, Card, Field, Select } from "../ui";

/** Every experiment says what ran, when and where, so the numbers can be repeated. */
export function Receipt({
  tool,
  version,
  ranOn,
  machine,
  command,
  note,
}: {
  tool: string;
  version: string;
  ranOn: string;
  machine: string;
  command: string;
  note: string;
}) {
  return (
    <details className="mt-5 border-t border-line pt-3 text-sm">
      <summary className="link min-h-11 cursor-pointer py-2.5">
        How we ran this: {tool} {version}, {ranOn}
      </summary>
      <p className="max-w-[70ch] text-muted">
        {note} {machine}.
      </p>
      <code className="mt-2 block relative overflow-x-auto rounded-control bg-bg p-3 font-mono text-[13px]">
        {command}
      </code>
    </details>
  );
}

export function LabHead({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="max-w-[68ch]">
      <h2 className="font-display text-3xl sm:text-4xl">{title}</h2>
      <p className="mt-3 text-lg text-muted">{children}</p>
    </div>
  );
}

/** Pick a workload and send the lab's finding to the plan. */
export function ApplyCard({
  lines,
  lineId,
  onLine,
  savedMicros,
  detail,
  disabled,
  applyLabel,
  onApply,
  onGoToWorkload,
}: {
  lines: WorkloadLine[];
  lineId: string;
  onLine: (id: string) => void;
  savedMicros: number;
  detail: string;
  disabled?: boolean;
  applyLabel: string;
  onApply: () => void;
  onGoToWorkload: () => void;
}) {
  const id = useId();
  if (lines.length === 0)
    return (
      <Card className="p-5">
        <p>
          <button type="button" className="link" onClick={onGoToWorkload}>
            Add a workload
          </button>{" "}
          to see what this is worth in dollars.
        </p>
      </Card>
    );
  return (
    <Card className="flex flex-col gap-4 p-5">
      <Field label="Apply to" htmlFor={id}>
        <Select id={id} value={lineId} onChange={(e) => onLine(e.target.value)}>
          {lines.map((l) => (
            <option key={l.id} value={l.id}>
              {l.label}
            </option>
          ))}
        </Select>
      </Field>
      <div>
        <p className="num font-display text-4xl" aria-live="polite">
          <span className={savedMicros > 0 ? "text-save" : savedMicros < 0 ? "text-danger" : ""}>
            {savedMicros < 0 ? "+" : ""}
            {formatUsd(Math.abs(savedMicros))}
          </span>
          <span className="text-base tracking-normal text-muted">
            {savedMicros < 0 ? " more a month" : " saved a month"}
          </span>
        </p>
        <p className="mt-1 text-sm text-muted">{detail}</p>
      </div>
      <Button type="button" variant="gold" disabled={disabled} onClick={onApply}>
        {applyLabel}
      </Button>
    </Card>
  );
}
