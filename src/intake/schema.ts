import { z } from "zod";
import { MODEL_IDS } from "@/data/pricing";
import { QUALITY_REQUIREMENTS, TASK_TYPES } from "@/engine/types";
import { VOLUME_UNITS } from "./volume";

/**
 * Output contract for the intake model. Every field carries `inferred` (was it guessed
 * rather than stated?) and a short `reason`. Two layers of protection:
 *  1. INTAKE_JSON_SCHEMA is sent to the model as a strict structured-output schema.
 *  2. The reply is still parsed with Zod below, field by field: we never trust the model.
 */

export const MAX_INTAKE_CHARS = 2000;
export const MAX_INTAKE_LINES = 10;
export const UNKNOWN_MODEL = "unknown";

const field = <T extends z.ZodType>(value: T) =>
  z.object({ value, inferred: z.boolean(), reason: z.string().max(300) });

/** Loose envelope: shape only. Per-field ranges are checked in normalize.ts. */
export const IntakeEnvelopeSchema = z.object({
  lines: z.array(z.record(z.string(), z.unknown())).max(50),
});

export const IntakeFieldSchemas = {
  label: field(z.string().trim().min(1).max(60)),
  model: field(z.enum([...MODEL_IDS, UNKNOWN_MODEL])),
  // The count exactly as stated and its period; code converts to per month (volume.ts).
  volumeAsStated: field(z.number().min(1).max(10_000_000_000)),
  volumeUnitAsStated: field(z.enum(VOLUME_UNITS)),
  avgInputTokens: field(z.number().int().min(1).max(2_000_000)),
  avgOutputTokens: field(z.number().int().min(1).max(1_000_000)),
  taskType: field(z.enum(TASK_TYPES)),
  quality: field(z.enum(QUALITY_REQUIREMENTS)),
  prefixPct: field(z.number().min(0).max(100)),
  batchPct: field(z.number().min(0).max(100)),
} as const;

export type IntakeFieldName = keyof typeof IntakeFieldSchemas;

const jsonField = (value: Record<string, unknown>) => ({
  type: "object",
  additionalProperties: false,
  required: ["value", "inferred", "reason"],
  properties: {
    value,
    inferred: { type: "boolean" },
    reason: { type: "string", description: "Why this value was guessed; empty if stated." },
  },
});

/** Sent to the model. Kept in sync with IntakeFieldSchemas by a test. */
export const INTAKE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["lines"],
  properties: {
    lines: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: Object.keys(IntakeFieldSchemas),
        properties: {
          label: jsonField({ type: "string" }),
          model: jsonField({ type: "string", enum: [...MODEL_IDS, UNKNOWN_MODEL] }),
          volumeAsStated: jsonField({ type: "number" }),
          volumeUnitAsStated: jsonField({ type: "string", enum: [...VOLUME_UNITS] }),
          avgInputTokens: jsonField({ type: "integer" }),
          avgOutputTokens: jsonField({ type: "integer" }),
          taskType: jsonField({ type: "string", enum: [...TASK_TYPES] }),
          quality: jsonField({ type: "string", enum: [...QUALITY_REQUIREMENTS] }),
          prefixPct: jsonField({ type: "number" }),
          batchPct: jsonField({ type: "number" }),
        },
      },
    },
  },
} as const;
