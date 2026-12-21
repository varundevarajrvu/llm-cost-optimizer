import { MODELS, PRICING_VERSION } from "@/data/pricing";
import { getTier } from "@/data/tiers";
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
}

export function makeCatalog(
  models: ModelPricing[],
  tierOf: Catalog["tierOf"],
  pricingVersion: string,
): Catalog {
  return { pricingVersion, models, tierOf };
}

export function findModel(catalog: Catalog, modelId: string): ModelPricing {
  const model = catalog.models.find((m) => m.modelId === modelId);
  if (!model) throw new Error(`Unknown model id: ${modelId}`);
  return model;
}

export const DEFAULT_CATALOG: Catalog = makeCatalog(MODELS, getTier, PRICING_VERSION);
