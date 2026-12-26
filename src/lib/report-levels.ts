import { COMMITTED_DISCOUNT } from "@/data/assumptions";
import { MODELS } from "@/data/pricing";
import type { Plan } from "@/engine/plan";
import type { Bucket, LineBuckets, WorkloadResult } from "@/engine/types";

/** How a saved report is read, shared by its page and its email so both quote the same figures. */

export const LEVELS: { key: keyof LineBuckets; title: string; note: string }[] = [
  { key: "safe", title: "Keep the models", note: "Caching and batch only" },
  { key: "lowRisk", title: "Same provider", note: "A cheaper model, scored close" },
  { key: "needsTesting", title: "Open to anything", note: "Needs testing first" },
];

export const nameOf = (id: string) => MODELS.find((m) => m.modelId === id)?.displayName ?? id;

/** A line without its own option at a level uses the next safer one. */
export const at = (b: LineBuckets, key: keyof LineBuckets): Bucket =>
  b[key] ?? (key === "needsTesting" ? b.lowRisk : null) ?? b.safe;

/** What one option changes, in words. */
export function describe(b: Bucket, currentId: string): string {
  const s = b.strategy;
  const parts: string[] = [];
  if (s.kind === "route") {
    const easy = s.slices.find((x) => x.modelId !== currentId) ?? s.slices[0];
    parts.push(`send the easy ${Math.round(easy.share * 100)}% to ${nameOf(easy.modelId)}`);
  } else if (s.kind === "switch") parts.push(`move to ${nameOf(s.slices[0].modelId)}`);
  if (b.byLever.caching > 0) parts.push("cache the fixed part of the prompt");
  if (b.byLever.batch > 0) parts.push("batch what can wait");
  const text = parts.length === 0 ? "no change" : parts.join(", then ");
  return `${text[0].toUpperCase()}${text.slice(1)}`;
}

/** The saved result, stage by stage, at one level of risk. Uses the report's own prices. */
export function stagesAt(
  result: WorkloadResult,
  key: keyof LineBuckets,
): Pick<Plan, "stages" | "savings" | "modelSplit" | "committedSavingsMicros"> {
  const buckets = result.lines.map((l) => at(l.buckets, key));
  const sum = (f: (b: Bucket) => number) => buckets.reduce((s, b) => s + f(b), 0);
  const today = result.totals.currentMicros;
  const model = sum((b) => b.byLever.model);
  const route = sum((b) => (b.strategy.kind === "route" ? b.byLever.model : 0));
  const prefixCache = sum((b) => b.byLever.caching);
  const batch = sum((b) => b.byLever.batch);
  return {
    stages: [
      today,
      today,
      today,
      today - model,
      today - model - prefixCache,
      today - model - prefixCache - batch,
    ],
    savings: { responseCache: 0, trim: 0, model, prefixCache, batch },
    modelSplit: { switch: model - route, route },
    committedSavingsMicros: sum((b) => Math.round(b.monthlyMicros * COMMITTED_DISCOUNT)),
  };
}
