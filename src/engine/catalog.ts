import { MODELS, PRICING_VERSION } from "@/data/pricing";
import { getTier, getTierPlacement } from "@/data/tiers";
import type { ModelPricing, QualityTier, TaskType } from "./types";

/**
 * The engine never imports price data directly; it is handed a Catalog. Production uses
 * DEFAULT_CATALOG. Tests use small fixture catalogs with round numbers, so a provider
 * changing a price next month doesn't break the maths tests.
 */
export interface Catalog {
  pricingVersion: string;
  models: ModelPricing[];
  tierOf(modelId: string, task: TaskType): QualityTier;
  /** Artificial Analysis Intelligence Index, or undefined when the model has no current score. */
  indexOf(modelId: string): number | undefined;
}

export function makeCatalog(
  models: ModelPricing[],
  tierOf: Catalog["tierOf"],
  pricingVersion: string,
  indexOf: Catalog["indexOf"] = () => undefined,
): Catalog {
  return { pricingVersion, models, tierOf, indexOf };
}

export function findModel(catalog: Catalog, modelId: string): ModelPricing {
  const model = catalog.models.find((m) => m.modelId === modelId);
  if (!model) throw new Error(`Unknown model id: ${modelId}`);
  return model;
}

export const DEFAULT_CATALOG: Catalog = makeCatalog(
  MODELS,
  getTier,
  PRICING_VERSION,
  (id) => getTierPlacement(id, "chat").intelligenceIndex,
);
