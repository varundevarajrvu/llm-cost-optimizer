import { findModel, DEFAULT_CATALOG } from "@/engine/catalog";
import { PROVIDER_NAMES } from "@/data/pricing";

/**
 * Said under every option that sends requests to a provider they don't go to today, or null when
 * the provider stays the same. Names the provider and claims nothing about where it runs.
 */
export function dataLocationNote(currentId: string, plannedIds: string[]): string | null {
  const provider = (id: string) => findModel(DEFAULT_CATALOG, id).provider;
  const added = [...new Set(plannedIds.map(provider))].filter((p) => p !== provider(currentId));
  if (added.length === 0) return null;
  const names = added.map((p) => PROVIDER_NAMES[p]).join(" and ");
  return `Your requests would be processed by ${names}. Check where ${added.length > 1 ? "they process" : "it processes"} data and whether your contracts allow it.`;
}
