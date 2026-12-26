"use client";

import { useState } from "react";
import { MAX_CACHE_HIT_RATE } from "@/data/assumptions";
import { DEFAULT_CATALOG } from "@/engine/catalog";
import { cacheEligibility, cacheHitRate, prefixTokens } from "@/engine/cost";
import type { DraftLine } from "@/lib/workload-draft";
import { Field, NumberInput } from "../ui";

const CAP = Math.round(MAX_CACHE_HIT_RATE * 100);
const MAX_ENTRY = 95;

/** What we assume when the user hasn't measured a rate, and where it comes from. */
function assumption(line: DraftLine): string {
  const model = DEFAULT_CATALOG.models.find((m) => m.modelId === line.modelId);
  if (!model || !Number.isFinite(line.requestsPerMonth) || !Number.isFinite(line.avgInputTokens))
    return "Worked out once a model, volume and prompt length are set.";
  const why = cacheEligibility(model, prefixTokens(line));
  if (why === "no_prefix") return "Not used: no part of this prompt repeats.";
  if (why !== "ok")
    return `${model.displayName} can’t cache this prompt. A rate only counts for models that can.`;
  const pct = Math.round(cacheHitRate(model, line.requestsPerMonth) * 100);
  return model.cacheStoragePer1MPerHour !== undefined
    ? `${pct}% assumed. This provider’s cache is paid for by the hour, so volume doesn’t change it.`
    : `${pct}% assumed from your volume.`;
}

/** The hit rate behind every caching saving: ours until the user enters a measured one. */
export function HitRateField({
  id,
  line,
  onChange,
}: {
  id: string;
  line: DraftLine;
  onChange: (pct: number | undefined) => void;
}) {
  const [open, setOpen] = useState(false);
  const own = line.cacheHitPct;
  const editing = open || own !== undefined;
  const link =
    "min-h-6 w-fit text-left text-sm font-medium text-accent underline underline-offset-4 hover:text-accent-hover";
  const seen = line.exportCachedPct !== undefined && (
    <p className="text-sm text-ink/80">
      Your export: {Math.round(line.exportCachedPct)}% of input tokens were read from cache. That is
      a share of all input, so it isn’t the hit rate itself.
    </p>
  );

  if (!editing)
    return (
      <div className="flex flex-col gap-1.5">
        <p className="text-[15px]">
          <span className="font-medium">Cache hit rate:</span> {assumption(line)}
        </p>
        {seen}
        <button type="button" className={link} onClick={() => setOpen(true)}>
          Use my measured rate
        </button>
      </div>
    );
  return (
    <Field
      label="Cache hit rate"
      htmlFor={id}
      helper={`Repeated tokens read from cache, from the API’s usage field. Ours: ${assumption(line)}`}
    >
      <NumberInput
        id={id}
        value={own ?? NaN}
        suffix="% of repeats"
        describedBy={`${id}-help`}
        onChange={(n) => onChange(Number.isFinite(n) ? Math.min(MAX_ENTRY, n) : undefined)}
      />
      {own !== undefined && own > CAP && (
        <p aria-live="polite" className="text-sm text-warn">
          Capped at {CAP}%: we never count on more, because deploys and bursts empty caches.
        </p>
      )}
      {seen}
      <button
        type="button"
        className={link}
        onClick={() => {
          setOpen(false);
          onChange(undefined);
        }}
      >
        Use our estimate
      </button>
    </Field>
  );
}
