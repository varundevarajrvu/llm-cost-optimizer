"use client";

import { ChevronDown, Copy, Trash2 } from "lucide-react";
import { ROUTING_EASY_SHARE } from "@/data/assumptions";
import { monthlyRequests, volumeCorrection, volumeExplanation } from "@/intake/volume";
import { MODELS, PROVIDER_NAMES } from "@/data/pricing";
import { PROVIDERS, type WorkloadLine } from "@/engine/types";
import type { DraftLine, FieldErrors } from "@/lib/workload-draft";
import { Button, Field, NumberInput, PercentInput, Select, TextInput } from "../ui";
import { HitRateField } from "./HitRateField";
import { formatPrice as price } from "@/lib/format";
import { QUALITY_OPTIONS, TASK_LABEL, TASK_OPTIONS } from "./labels";

const LABEL_MAX = 60;

interface LineCardProps {
  line: DraftLine;
  index: number;
  /** Helper text only on the first line, so it isn't repeated on every line. */
  showHelp?: boolean;
  errors?: FieldErrors;
  canRemove: boolean;
  onChange: (patch: Partial<DraftLine>) => void;
  onRemove: () => void;
  onDuplicate: () => void;
}

export function LineCard({
  line,
  index,
  showHelp = index === 0,
  errors = {},
  canRemove,
  onChange,
  onRemove,
  onDuplicate,
}: LineCardProps) {
  const id = (field: keyof WorkloadLine) => `${line.id}-${field}`;
  const inferred = (field: keyof WorkloadLine) => line.inferred?.[field];
  // Point at the error when there is one, else at helper text only if it's rendered.
  const describedBy = (field: keyof WorkloadLine, hasHelp = showHelp) =>
    errors[field] ? `${id(field)}-error` : hasHelp ? `${id(field)}-help` : undefined;
  const quality = QUALITY_OPTIONS.find((q) => q.value === line.quality);
  const estimatePct = Math.round(ROUTING_EASY_SHARE[line.taskType] * 100);

  return (
    <fieldset className={index > 0 ? "border-t border-line pt-8" : undefined}>
      <legend className="sr-only">Workload {index + 1}</legend>
      <div className="mb-5 flex items-start justify-between gap-3">
        <div className="flex-1">
          <Field
            label="Name"
            htmlFor={id("label")}
            error={errors.label}
            // Say so before the 60-character cap silently stops a paste.
            helper={
              line.label.length >= LABEL_MAX - 10
                ? `${line.label.length}/${LABEL_MAX} characters`
                : undefined
            }
          >
            <TextInput
              id={id("label")}
              value={line.label}
              maxLength={LABEL_MAX}
              placeholder="e.g. Support bot"
              invalid={!!errors.label}
              aria-describedby={describedBy("label", line.label.length >= LABEL_MAX - 10)}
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
            className="min-w-11 px-0"
          >
            <Copy size={16} aria-hidden />
          </Button>
          {canRemove && (
            <Button
              variant="ghost"
              type="button"
              onClick={onRemove}
              aria-label={`Remove ${line.label || `line ${index + 1}`}`}
              className="min-w-11 px-0"
            >
              <Trash2 size={16} aria-hidden />
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <Field
          label="Model you use today"
          htmlFor={id("modelId")}
          error={errors.modelId}
          inferred={inferred("modelId")}
          helper={showHelp ? "Price per 1M input / output tokens." : undefined}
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
          helper={
            showHelp
              ? "Count every model call as a request, including agent steps, background jobs, retries and fallbacks. Shorthand works: 40k, 1.2M, 2 lakh."
              : undefined
          }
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
          {/* Converting "per night" to per month is a real assumption, so say it and offer the
              other reading in one click. Hidden once the user types their own number. */}
          {line.volumeAsStated &&
            line.requestsPerMonth ===
              monthlyRequests(line.volumeAsStated.value, line.volumeAsStated.unit) && (
              <p className="text-sm text-ink/80">
                {volumeExplanation(line.volumeAsStated.value, line.volumeAsStated.unit)}{" "}
                <button
                  type="button"
                  className="font-medium text-accent underline underline-offset-4 hover:text-accent-hover"
                  onClick={() =>
                    onChange({
                      requestsPerMonth: volumeCorrection(
                        line.volumeAsStated!.value,
                        line.volumeAsStated!.unit,
                      ).requestsPerMonth,
                      volumeAsStated: undefined,
                    })
                  }
                >
                  {volumeCorrection(line.volumeAsStated.value, line.volumeAsStated.unit).label}
                </button>
              </p>
            )}
        </Field>

        <Field
          label="Avg input tokens"
          htmlFor={id("avgInputTokens")}
          error={errors.avgInputTokens}
          inferred={inferred("avgInputTokens")}
          helper={
            showHelp
              ? "Everything you send. ~750 words ≈ 1,000 tokens. Include image and PDF-page tokens in input tokens; your provider’s usage export shows them."
              : undefined
          }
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
          helper={showHelp ? "What it writes back. A short reply is 100–300." : undefined}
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
          helper={showHelp ? "Ratings are per task, so this matters." : undefined}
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
      </div>

      <details className="group mt-6 rounded-control border border-line">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2 text-[15px]">
          <span>
            <span className="font-medium text-ink">More settings</span>{" "}
            <span className="text-muted">
              {quality?.label} · {line.prefixPct}% repeated · {line.batchPct}% can wait
            </span>
          </span>
          <ChevronDown
            size={18}
            aria-hidden
            className="shrink-0 text-muted transition-transform group-open:rotate-180"
          />
        </summary>
        <div className="grid gap-5 border-t border-line p-4 sm:grid-cols-2">
          <Field
            label="Quality requirement"
            htmlFor={id("quality")}
            inferred={inferred("quality")}
            helper={showHelp ? quality?.help : undefined}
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
            helper={showHelp ? "Same on every request: system prompt, shared docs." : undefined}
          >
            <PercentInput
              id={id("prefixPct")}
              label="Repeated prefix"
              max={95}
              capNote="each user’s own message is never repeated"
              value={line.prefixPct}
              describedBy={describedBy("prefixPct")}
              onChange={(v) => onChange({ prefixPct: v })}
            />
          </Field>

          <HitRateField
            id={id("cacheHitPct")}
            line={line}
            onChange={(v) => onChange({ cacheHitPct: v })}
          />

          <Field
            label="Can wait up to 24h"
            htmlFor={id("batchPct")}
            inferred={inferred("batchPct")}
            helper={showHelp ? "Nightly jobs, backfills: anything nobody waits on." : undefined}
          >
            <PercentInput
              id={id("batchPct")}
              label="Can wait up to 24h"
              value={line.batchPct}
              describedBy={describedBy("batchPct")}
              onChange={(v) => onChange({ batchPct: v })}
            />
          </Field>

          {/* Routing never applies to must_stay_frontier, so the field would do nothing there. */}
          {line.quality !== "must_stay_frontier" && (
            <Field
              label="Easy enough for a small model"
              htmlFor={id("easySharePct")}
              inferred={inferred("easySharePct")}
              helper={
                line.easySharePct === undefined
                  ? `Our estimate for ${TASK_LABEL[line.taskType].toLowerCase()}: ${estimatePct}%. Set your own if you know your traffic.`
                  : `Your figure. Our estimate for ${TASK_LABEL[line.taskType].toLowerCase()} is ${estimatePct}%.`
              }
            >
              <PercentInput
                id={id("easySharePct")}
                label="Easy enough for a small model"
                max={90}
                capNote="some requests are always hard"
                value={line.easySharePct ?? estimatePct}
                describedBy={describedBy("easySharePct", true)}
                onChange={(v) => onChange({ easySharePct: v })}
              />
              {line.easySharePct !== undefined && (
                <button
                  type="button"
                  onClick={() => onChange({ easySharePct: undefined })}
                  className="w-fit text-sm font-medium text-accent underline underline-offset-4 hover:text-accent-hover"
                >
                  Use our estimate
                </button>
              )}
            </Field>
          )}
        </div>
      </details>
    </fieldset>
  );
}
