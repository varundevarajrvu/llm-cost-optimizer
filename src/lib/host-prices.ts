import { ENDPOINTS, type HostedEndpoint } from "@/data/endpoints";
import { getModel } from "@/data/pricing";
import { sliceCostMicros } from "@/engine/cost";
import type { ModelPricing, WorkloadLine } from "@/engine/types";

/**
 * One open model across hosts, for comparing only. Nothing here reaches the recommendation
 * engine; it borrows the engine's cost formula so the monthly figure is worked out the same way.
 */
export interface HostModel {
  /** Id of the same model in the plan catalog. */
  modelId: string;
  name: string;
  hosts: HostedEndpoint[];
  /** Said under the table: hosts whose price page we read and didn't find the model on. */
  notListed: string;
}

export const HOST_MODELS: HostModel[] = [
  {
    modelId: "openai/gpt-oss-120b",
    name: "GPT-OSS 120B",
    notListed: "We didn’t find it on the Together AI or Hyperbolic price pages.",
  },
  {
    modelId: "zai-org/GLM-5.3",
    name: "GLM 5.3",
    notListed: "Groq doesn’t list it.",
  },
].map((m) => ({ ...m, hosts: ENDPOINTS.filter((e) => e.catalogId === m.modelId) }));

/**
 * The whole workload on one host, at its input and output prices. No caching or batch: we haven't
 * reviewed every host's cache rules, so counting them would favour whichever host we know best.
 */
export function hostMonthlyMicros(e: HostedEndpoint, lines: WorkloadLine[]): number {
  const model: ModelPricing = {
    ...getModel(e.catalogId!),
    longContext: undefined,
    inputPer1M: e.inputPer1M,
    outputPer1M: e.outputPer1M,
  };
  return lines.reduce(
    (sum, l) =>
      sum +
      sliceCostMicros(
        model,
        l,
        l.requestsPerMonth,
        { optInCaching: false, batch: false, noCaching: true },
        true,
      ),
    0,
  );
}

/** Which hosts have the lowest value in a row. Empty with fewer than two values to compare. */
export function cheapestAt(values: (number | undefined)[]): boolean[] {
  const known = values.filter((v) => v !== undefined);
  const min = Math.min(...known);
  const tied = known.every((v) => v === min);
  return values.map((v) => known.length > 1 && !tied && v === min);
}
