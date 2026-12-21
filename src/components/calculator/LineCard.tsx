"use client";

import { Copy, Trash2 } from "lucide-react";
import { MODELS, PROVIDER_NAMES } from "@/data/pricing";
import { PROVIDERS, type WorkloadLine } from "@/engine/types";
import type { DraftLine, FieldErrors } from "@/lib/workload-draft";
import { Button, Field, NumberInput, PercentInput, Select, TextInput } from "../ui";
import { QUALITY_OPTIONS, TASK_OPTIONS } from "./labels";

interface LineCardProps {
  line: DraftLine;
  index: number;
  errors?: FieldErrors;
  canRemove: boolean;
  onChange: (patch: Partial<DraftLine>) => void;
  onRemove: () => void;
  onDuplicate: () => void;
}

const price = (n: number) => `$${n < 1 ? n.toFixed(3).replace(/0+$/, "") : n}`;

export function LineCard({
  line,
  index,
  errors = {},
  canRemove,
  onChange,
  onRemove,
  onDuplicate,
}: LineCardProps) {
  const id = (field: keyof WorkloadLine) => `${line.id}-${field}`;
  const inferred = (field: keyof WorkloadLine) => line.inferred?.[field];
  const describedBy = (field: keyof WorkloadLine) =>
    errors[field] ? `${id(field)}-error` : `${id(field)}-help`;
  const quality = QUALITY_OPTIONS.find((q) => q.value === line.quality);

  return (
    <fieldset className="rounded-[8px] border border-line bg-surface p-5 shadow-soft sm:p-6">
      <legend className="sr-only">Workload line {index + 1}</legend>
      <div className="mb-5 flex items-start justify-between gap-3">
        <div className="flex-1">
          <Field label={`Line ${index + 1} name`} htmlFor={id("label")} error={errors.label}>
            <TextInput
              id={id("label")}
              value={line.label}
              maxLength={60}
              placeholder="e.g. Support bot"
              invalid={!!errors.label}
              onChange={(e) => onChange({ label: e.target.value })}
            />
          </Field>
        </div>
        <div className="flex gap-1 pt-6">
          <Button
            variant="ghost"
            type="button"
            onClick={onDuplicate}
            aria-label={`Duplicate ${line.label || `line ${index + 1}`}`}
            className="px-2.5"
          >
            <Copy size={16} aria-hidden />
          </Button>
          {canRemove && (
            <Button
              variant="ghost"
              type="button"
              onClick={onRemove}
              aria-label={`Remove ${line.label || `line ${index + 1}`}`}
              className="px-2.5"
            >
              <Trash2 size={16} aria-hidden />
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Model you use today"
          htmlFor={id("modelId")}
          error={errors.modelId}
          inferred={inferred("modelId")}
          helper="Price per 1M input / output tokens."
        >
          <Select
            id={id("modelId")}
            value={line.modelId}
            invalid={!!errors.modelId}
            aria-describedby={describedBy("modelId")}
            onChange={(e) => onChange({ modelId: e.target.value })}
          >
            <option value="" disabled>
              Choose a model…
            </option>
            {PROVIDERS.map((p) => (
              <optgroup key={p} label={PROVIDER_NAMES[p]}>
                {MODELS.filter((m) => m.provider === p).map((m) => (
                  <option key={m.modelId} value={m.modelId}>
                    {m.displayName} · {price(m.inputPer1M)} / {price(m.outputPer1M)}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </Field>

        <Field
          label="Requests per month"
          htmlFor={id("requestsPerMonth")}
          error={errors.requestsPerMonth}
          inferred={inferred("requestsPerMonth")}
          helper="Shorthand works: 40k, 1.2M, 2 lakh. Per day × 30."
        >
          <NumberInput
            id={id("requestsPerMonth")}
            value={line.requestsPerMonth}
            suffix="req / month"
            unit="requests / month"
            invalid={!!errors.requestsPerMonth}
            describedBy={describedBy("requestsPerMonth")}
            onChange={(v) => onChange({ requestsPerMonth: v })}
          />
        </Field>

        <Field
          label="Avg input tokens"
          htmlFor={id("avgInputTokens")}
          error={errors.avgInputTokens}
          inferred={inferred("avgInputTokens")}
          helper="Everything you send: system prompt, context, user message. ~750 words ≈ 1,000 tokens."
        >
          <NumberInput
            id={id("avgInputTokens")}
            value={line.avgInputTokens}
            suffix="tokens"
            unit="tokens"
            invalid={!!errors.avgInputTokens}
            describedBy={describedBy("avgInputTokens")}
            onChange={(v) => onChange({ avgInputTokens: v })}
          />
        </Field>

        <Field
          label="Avg output tokens"
          htmlFor={id("avgOutputTokens")}
          error={errors.avgOutputTokens}
          inferred={inferred("avgOutputTokens")}
          helper="What the model writes back. A short reply is ~100–300 tokens."
        >
          <NumberInput
            id={id("avgOutputTokens")}
            value={line.avgOutputTokens}
            suffix="tokens"
            unit="tokens"
            invalid={!!errors.avgOutputTokens}
            describedBy={describedBy("avgOutputTokens")}
            onChange={(v) => onChange({ avgOutputTokens: v })}
          />
        </Field>

        <Field
          label="Task type"
          htmlFor={id("taskType")}
          inferred={inferred("taskType")}
          helper="Model quality is rated per task, so this changes the recommendation."
        >
          <Select
            id={id("taskType")}
            value={line.taskType}
            aria-describedby={describedBy("taskType")}
            onChange={(e) => onChange({ taskType: e.target.value as DraftLine["taskType"] })}
          >
            {TASK_OPTIONS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Quality requirement"
          htmlFor={id("quality")}
          inferred={inferred("quality")}
          helper={quality?.help}
        >
          <Select
            id={id("quality")}
            value={line.quality}
            aria-describedby={describedBy("quality")}
            onChange={(e) => onChange({ quality: e.target.value as DraftLine["quality"] })}
          >
            {QUALITY_OPTIONS.map((q) => (
              <option key={q.value} value={q.value}>
                {q.label}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Repeated prefix"
          htmlFor={id("prefixPct")}
          inferred={inferred("prefixPct")}
          helper="Share of input that's the same every time (system prompt, shared docs). Drives caching."
        >
          <PercentInput
            id={id("prefixPct")}
            label="Repeated prefix"
            max={95}
            capNote="each user's own message is never repeated"
            value={line.prefixPct}
            describedBy={describedBy("prefixPct")}
            onChange={(v) => onChange({ prefixPct: v })}
          />
        </Field>

        <Field
          label="Can wait up to 24h"
          htmlFor={id("batchPct")}
          inferred={inferred("batchPct")}
          helper="Share of requests nobody is waiting on (nightly jobs, backfills). Drives batch pricing."
        >
          <PercentInput
            id={id("batchPct")}
            label="Can wait up to 24h"
            value={line.batchPct}
            describedBy={describedBy("batchPct")}
            onChange={(v) => onChange({ batchPct: v })}
          />
        </Field>
      </div>
    </fieldset>
  );
}
