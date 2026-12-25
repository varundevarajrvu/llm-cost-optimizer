import type { QualityRequirement, TaskType } from "@/engine/types";

export const TASK_OPTIONS: { value: TaskType; label: string }[] = [
  { value: "chat", label: "Chat / assistant" },
  { value: "classification_extraction", label: "Classification / extraction" },
  { value: "summarisation", label: "Summarisation" },
  { value: "code_generation", label: "Code generation" },
  { value: "rag_qa", label: "RAG / Q&A over documents" },
  { value: "agentic_multistep", label: "Agentic, multi-step with tools" },
];

export const QUALITY_OPTIONS: { value: QualityRequirement; label: string; help: string }[] = [
  {
    value: "must_stay_frontier",
    label: "Top models only",
    help: "Only models scoring 55+ on the Artificial Analysis Intelligence Index. No routing.",
  },
  {
    value: "good_enough",
    label: "Good enough",
    help: "Solid models are fine; easy requests may go to a small model.",
  },
  {
    value: "cheapest_that_works",
    label: "Cheapest that works",
    help: "Any model rated adequate for this task.",
  },
];

export const QUALITY_LABEL = Object.fromEntries(
  QUALITY_OPTIONS.map((o) => [o.value, o.label]),
) as Record<QualityRequirement, string>;

export const TASK_LABEL = Object.fromEntries(TASK_OPTIONS.map((o) => [o.value, o.label])) as Record<
  TaskType,
  string
>;
