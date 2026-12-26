import { DEFAULT_CATALOG, findModel } from "@/engine/catalog";
import { MAX_CACHE_HIT_RATE } from "@/data/assumptions";
import { cacheEligibility, cacheHitRate, prefixTokens } from "@/engine/cost";
import {
  breakEvenRedoPct,
  buildPlan,
  type LineLevers,
  NO_CHANGES,
  type PlanLever,
  type PlanSettings,
  planLine,
} from "@/engine/plan";
import type { LineResult, WorkloadLine } from "@/engine/types";

/**
 * "What to do this week": every change worth considering for each line, costed on its own so
 * the list can be ranked. Inside a plan the same change is worth more or less, because earlier
 * changes shrink what later ones act on; the waterfall shows that.
 */

export type Risk = "safe" | "validate" | "experimental";
export type Evidence = "estimated" | "replay" | "validated";

export interface Action {
  id: string;
  lineId: string;
  lineLabel: string;
  lever: PlanLever;
  risk: Risk;
  evidence: Evidence;
  /** 1 = a flag, 2 = an afternoon, 3 = a project. */
  effort: 1 | 2 | 3;
  title: string;
  /** Saving with only this change, micro-dollars a month. Negative = costs more. */
  aloneMicros: number;
  /** Levers this action switches on. */
  on: Partial<LineLevers>;
  /** Is it in the plan right now? */
  active: boolean;
  targetId?: string;
}

const name = (id: string) => findModel(DEFAULT_CATALOG, id).displayName;
const count = (n: number) => Math.round(n).toLocaleString("en-US");

export function actionsFor(
  result: LineResult,
  line: WorkloadLine,
  levers: LineLevers,
  settings: PlanSettings,
): Action[] {
  const alone = (on: Partial<LineLevers>) => {
    const plan = buildPlan([{ line, levers: { ...NO_CHANGES, ...on } }], settings);
    return plan.savedMicros;
  };
  const make = (a: Omit<Action, "lineId" | "lineLabel" | "aloneMicros" | "id">): Action => ({
    ...a,
    id: `${line.id}:${a.lever}:${a.targetId ?? ""}`,
    lineId: line.id,
    lineLabel: line.label,
    aloneMicros: alone(a.on),
  });
  const model = findModel(DEFAULT_CATALOG, line.modelId);
  const out: Action[] = [];

  if (model.caching === "opt_in" && cacheEligibility(model, prefixTokens(line)) === "ok")
    out.push(
      make({
        lever: "prefixCache",
        risk: "safe",
        evidence: "estimated",
        effort: 1,
        title: `Cache the ${count(prefixTokens(line))}-token repeated prefix`,
        on: { prefixCache: true },
        active: levers.prefixCache,
      }),
    );
  if (line.batchPct > 0 && (model.batchDiscount ?? model.offPeakDiscount))
    out.push(
      make({
        lever: "batch",
        risk: "safe",
        evidence: "estimated",
        effort: 2,
        title: `Send the ${line.batchPct}% that can wait through ${model.batchDiscount ? "the batch API" : "off-peak hours"}`,
        on: { batch: true },
        active: levers.batch,
      }),
    );
  const { lowRisk, needsTesting } = result.buckets;
  if (lowRisk) {
    const id = lowRisk.strategy.slices[0].modelId;
    out.push(
      make({
        lever: "model",
        risk: "validate",
        evidence: levers.quality?.candidatePct === undefined ? "estimated" : "validated",
        effort: 2,
        title: `Move from ${name(line.modelId)} to ${name(id)}`,
        on: { model: { kind: "lowRisk" }, escalationPct: levers.escalationPct },
        active: levers.model.kind === "lowRisk",
        targetId: id,
      }),
    );
  }
  if (needsTesting) {
    const s = needsTesting.strategy;
    const id = s.slices.at(-1)!.modelId;
    out.push(
      make({
        lever: "model",
        risk: "experimental",
        evidence: levers.quality?.candidatePct === undefined ? "estimated" : "validated",
        effort: 3,
        title:
          s.kind === "route"
            ? `Route the easiest ${Math.round(s.slices[1].share * 100)}% to ${name(id)}`
            : `Test ${name(id)} in place of ${name(line.modelId)}`,
        on: { model: { kind: "needsTesting" }, escalationPct: levers.escalationPct },
        active: levers.model.kind === "needsTesting",
        targetId: id,
      }),
    );
  }
  if (levers.trimTokens > 0)
    out.push(
      make({
        lever: "trim",
        risk: "validate",
        evidence: "estimated",
        effort: 2,
        title: `Cut ${count(levers.trimTokens)} tokens from every prompt`,
        on: { trimTokens: levers.trimTokens },
        active: true,
      }),
    );
  if (levers.hitPct > 0)
    out.push(
      make({
        lever: "responseCache",
        risk: "experimental",
        evidence: "estimated",
        effort: 3,
        title: `Answer ${levers.hitPct}% of requests from a response cache`,
        on: { hitPct: levers.hitPct },
        active: true,
      }),
    );
  return out;
}

const RISK_ORDER: Record<Risk, number> = { safe: 0, validate: 1, experimental: 2 };

/**
 * Biggest saving first, marked down for work and uncertainty: a sure $300 beats a maybe $350.
 * The weights are ours and only affect order, never an amount shown.
 */
export function rankActions(actions: Action[]): Action[] {
  const weight = (a: Action) =>
    a.aloneMicros * [1, 0.8, 0.6][RISK_ORDER[a.risk]] * [1, 0.95, 0.85][a.effort - 1];
  return actions.filter((a) => a.aloneMicros !== 0).sort((a, b) => weight(b) - weight(a));
}

// ── Detail for one action ───────────────────────────────────────────────────────────────────

const usd4 = (n: number) => `$${n < 0.01 ? n.toPrecision(3) : n.toFixed(4)}`;

/** A break-even share, rounded down so the sentence never promises more than the plan shows. */
export const redoPctText = (pct: number) =>
  pct < 0.1 ? "less than 0.1%" : `${Math.floor(pct * (pct < 10 ? 10 : 1)) / (pct < 10 ? 10 : 1)}%`;

/** How many redone calls a line's model change can absorb, or null when it saves nothing. */
export function breakEvenText(
  line: WorkloadLine,
  levers: LineLevers,
  settings: PlanSettings,
): string | null {
  const pct = breakEvenRedoPct(line, levers, settings);
  return pct === null
    ? null
    : `This change still saves money until ${redoPctText(pct)} of calls have to be redone on ${name(line.modelId)}.`;
}

export interface ActionDetail {
  math: string[];
  assumptions: string[];
  test: string[];
  recipe: { file: string; code: string };
}

const LITELLM_PREFIX: Record<string, string> = {
  openai: "openai",
  anthropic: "anthropic",
  google: "gemini",
  mistral: "mistral",
  deepseek: "deepseek",
  groq: "groq",
  together: "together_ai",
};
const LITELLM_KEY: Record<string, string> = {
  openai: "OPENAI_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
  google: "GEMINI_API_KEY",
  mistral: "MISTRAL_API_KEY",
  deepseek: "DEEPSEEK_API_KEY",
  groq: "GROQ_API_KEY",
  together: "TOGETHERAI_API_KEY",
};

/** First step of every model and cache test: real traffic, not made-up prompts. */
const REPLAY =
  "Replay a sample of recent production traces, for example from Langfuse or Helicone, through the new setup.";

/** The what-if slider's name, quoted wherever the copy sends people to it. */
export const REDO_LABEL = "Calls that fail checks and are redone on today’s model";

/** The hit rate a caching saving rests on, and whether it is ours or the user's. */
function hitRateNotes(line: WorkloadLine): string[] {
  const model = findModel(DEFAULT_CATALOG, line.modelId);
  const used = Math.round(cacheHitRate(model, line.requestsPerMonth, line.cacheHitPct) * 100);
  const cap = Math.round(MAX_CACHE_HIT_RATE * 100);
  if (line.cacheHitPct !== undefined)
    return [
      line.cacheHitPct > cap
        ? `${used}% of repeated tokens are read from cache. You entered ${line.cacheHitPct}%, and we never count on more than ${cap}%.`
        : `${used}% of repeated tokens are read from cache, the rate you entered.`,
    ];
  return [
    `${used}% of repeated tokens are read from cache. We assumed that from your volume; enter your own under More settings on the Workload tab.`,
    "Requests arrive evenly through the month. Bursty traffic hits the cache more, sparse traffic less.",
    `We never assume more than ${cap}% of reads hit the cache.`,
  ];
}

/** YAML double-quoted string: safe for any label the user typed. */
const yaml = (s: string) => JSON.stringify(s);
const alias = (s: string, i: number) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || `line-${i + 1}`;

function modelEntry(modelName: string, modelId: string): string {
  const m = findModel(DEFAULT_CATALOG, modelId);
  return `  - model_name: ${yaml(modelName)}
    litellm_params:
      model: ${yaml(`${LITELLM_PREFIX[m.provider]}/${m.modelId}`)}
      api_key: ${yaml(`os.environ/${LITELLM_KEY[m.provider]}`)}
      input_cost_per_token: ${(m.inputPer1M / 1e6).toExponential()}
      output_cost_per_token: ${(m.outputPer1M / 1e6).toExponential()}`;
}

/** A LiteLLM proxy config for the plan's models. Keys are read from the environment. */
export function litellmConfig(items: { line: WorkloadLine; levers: LineLevers }[]): string {
  const blocks: string[] = [];
  const fallbacks: string[] = [];
  const used = new Set<string>();
  items.forEach(({ line, levers }, i) => {
    let a = alias(line.label, i);
    while (used.has(a)) a = `${a}-${i + 1}`;
    used.add(a);
    const { strategy } = planLine(line, levers);
    if (strategy.kind === "route") {
      blocks.push(modelEntry(a, strategy.slices[0].modelId));
      blocks.push(modelEntry(`${a}-easy`, strategy.slices[1].modelId));
      fallbacks.push(`    - ${yaml(`${a}-easy`)}: [${yaml(a)}]`);
    } else {
      blocks.push(modelEntry(a, strategy.slices[0].modelId));
      if (strategy.kind === "switch") {
        blocks.push(modelEntry(`${a}-before`, line.modelId));
        fallbacks.push(`    - ${yaml(a)}: [${yaml(`${a}-before`)}]`);
      }
    }
  });
  return `# LiteLLM proxy config from Tokenfloor. Test before production.
# Your app calls the model_name; "-easy" names take the requests you classify as easy.
# Run: litellm --config litellm.yaml
model_list:
${blocks.join("\n")}
${fallbacks.length ? `\nlitellm_settings:\n  fallbacks:\n${fallbacks.join("\n")}\n` : ""}`;
}

export function detailFor(
  action: Action,
  line: WorkloadLine,
  levers: LineLevers,
  settings: PlanSettings,
): ActionDetail {
  const today = findModel(DEFAULT_CATALOG, line.modelId);
  const only = planLine(line, { ...NO_CHANGES, ...action.on }, settings);
  const per = (micros: number) => usd4(micros / 1e6 / line.requestsPerMonth);
  const base = [
    `Today: ${count(line.requestsPerMonth)} requests × ${per(only.currentMicros)} each`,
    `With this change: ${per(only.plannedMicros)} per request`,
  ];
  switch (action.lever) {
    case "prefixCache":
      return {
        math: [
          ...base,
          `Cached tokens are read at $${today.cacheReadPer1M}/M instead of $${today.inputPer1M}/M. First use in each window is written at $${today.cacheWritePer1M ?? today.inputPer1M}/M.`,
        ],
        assumptions: [
          ...hitRateNotes(line),
          `${line.prefixPct}% of your prompt is identical every time and comes first.`,
        ],
        test: [
          REPLAY,
          "Compare total tokens, cost and latency with today. JSON or schema pass rates, field accuracy on messy inputs, and retries or fallbacks should stay the same.",
          "Divide the cached tokens in the API’s usage field by the repeated tokens you sent. Enter that under “Cache hit rate” on the Workload tab.",
        ],
        recipe:
          today.provider === "anthropic"
            ? {
                file: "cache.py",
                code: `client.messages.create(
    model="${today.modelId}",
    max_tokens=1024,
    system=[{
        "type": "text",
        "text": SYSTEM_PROMPT,  # identical on every request, and first
        "cache_control": {"type": "ephemeral"},
    }],
    messages=[{"role": "user", "content": question}],
)
# Check response.usage.cache_read_input_tokens`,
              }
            : {
                file: "cache.txt",
                code: `1. Put the repeated text first and the user's message last.
2. Turn on caching as described here:
   ${today.cacheSourceUrl ?? today.sourceUrl}
3. Read the cached-token count in the response usage.`,
              },
      };
    case "batch":
      return {
        math: [
          ...base,
          `${line.batchPct}% of requests get ${Math.round((today.batchDiscount ?? today.offPeakDiscount ?? 0) * 100)}% off list price.`,
        ],
        assumptions: [
          "Results can arrive up to 24 hours later.",
          today.batchStacksWithCache
            ? "This provider applies cache prices inside a batch."
            : "This provider doesn’t apply cache prices inside a batch, so we use whichever is cheaper.",
        ],
        test: [
          "Send one night’s job through the batch API and match every reply to its request by ID.",
          "Handle expired and failed items, then re-run just those.",
        ],
        recipe: {
          file: "batch.txt",
          code: `1. Write each request as one JSON line with your own custom ID.
2. Submit the file: ${today.batchSourceUrl ?? today.sourceUrl}
3. Poll until it finishes. Don't assume replies come back in order.
4. Match replies by custom ID and retry the failures.`,
        },
      };
    case "model": {
      const target = findModel(DEFAULT_CATALOG, action.targetId!);
      const route = only.strategy.kind === "route";
      const from = DEFAULT_CATALOG.indexOf(today.modelId);
      const to = DEFAULT_CATALOG.indexOf(target.modelId);
      const breakEven = breakEvenText(
        line,
        { ...levers, model: action.on.model!, quality: undefined },
        settings,
      );
      return {
        math: [
          ...base,
          `${today.displayName}: $${today.inputPer1M}/M in, $${today.outputPer1M}/M out`,
          `${target.displayName}: $${target.inputPer1M}/M in, $${target.outputPer1M}/M out`,
        ],
        assumptions: [
          from !== undefined && to !== undefined
            ? `Artificial Analysis index ${from} today, ${to} for this model. That is a general score, not your task.`
            : "One of these models has no benchmark score, so its rating is our reading of the provider’s docs.",
          ...(target.thinkingByDefault
            ? ["This model reasons by default, so we count 1.5× your output tokens."]
            : []),
          ...(target.provider !== today.provider
            ? ["Another provider counts tokens differently, often by 10–30%."]
            : []),
          levers.escalationPct > 0
            ? `${levers.escalationPct}% of ${route ? "routed calls" : "calls"} fail checks and run again on ${today.displayName}.`
            : `No ${route ? "routed call" : "call"} has to be redone. Raise the “${REDO_LABEL}” slider to test that.`,
          ...(breakEven ? [breakEven] : []),
        ],
        test: [
          `${REPLAY} Use 100 or more, with your hardest and messiest inputs.`,
          "Compare total tokens and cost, how often the JSON or schema is valid, whether each field is right, and latency.",
          `Count the calls that needed a retry or fallback, and set the “${REDO_LABEL}” slider to that share.`,
          "Enter both pass rates under “Your test results”. If the new model misses your bar, the plan drops it.",
        ],
        recipe: {
          file: "litellm.yaml",
          code: litellmConfig([{ line, levers: { ...NO_CHANGES, ...action.on } }]),
        },
      };
    }
    case "trim":
      return {
        math: [
          ...base,
          `${count(levers.trimTokens)} fewer input tokens on every request that reaches the model.`,
        ],
        assumptions: [
          "Tokens come out of the changing part of the prompt before the cached prefix.",
          "Answers stay as good. In our LLMLingua-2 run at 65% length every fact survived, but 3 of 13 “not”s were dropped until we told it to keep them. The recipe does that.",
        ],
        test: [
          "Check that every number, name, rule and “not” you rely on is still in the shorter prompt.",
          "Run the same 100 requests with both prompts and compare pass rates.",
        ],
        recipe: {
          file: "compress.py",
          code: `# pip install llmlingua==0.2.2
from llmlingua import PromptCompressor

compressor = PromptCompressor(
    "microsoft/llmlingua-2-bert-base-multilingual-cased-meetingbank",
    use_llmlingua2=True,
)
result = compressor.compress_prompt(
    context,           # documents, not your instructions
    rate=0.65,
    # Without the negations here, "do not make something up" can lose its "not".
    force_tokens=["\\n", ".", ":", "?", "!", "not", "no", "never", "without", "cannot"],
    force_reserve_digit=True,
)
prompt = result["compressed_prompt"]`,
        },
      };
    case "responseCache":
      return {
        math: [
          ...base,
          `${levers.hitPct}% of requests never reach the model. Hosting costs $${settings.cacheFixedUsd} a month and lookups $${settings.lookupUsdPer1k} per 1,000.`,
        ],
        assumptions: [
          "Hits are correct. In our GPTCache replay, 9 of 31 hits were wrong at a 0.8 threshold and none of 13 at 0.95.",
          "Answers don’t depend on who is asking or on data that changes.",
        ],
        test: [
          `${REPLAY} Read every hit by hand.`,
          "Compare total tokens and cost, latency, JSON or schema pass rates, field accuracy on messy inputs, and calls that needed a retry or fallback.",
          "Enter the hit rate you measured on the Response cache tab.",
          "Start with exact matches. Loosen the threshold only while wrong hits stay at zero.",
        ],
        recipe: {
          file: "response_cache.py",
          code: `# pip install gptcache==0.1.44 onnxruntime faiss-cpu "transformers<5" sqlalchemy
from gptcache import Cache, Config
from gptcache.embedding import Onnx
from gptcache.manager import CacheBase, VectorBase, get_data_manager
from gptcache.processor.pre import get_prompt
from gptcache.similarity_evaluation.distance import SearchDistanceEvaluation

onnx = Onnx()
cache = Cache()  # one per model, prompt version and customer
cache.init(
    pre_embedding_func=get_prompt,
    embedding_func=onnx.to_embeddings,
    data_manager=get_data_manager(
        CacheBase("sqlite"), VectorBase("faiss", dimension=onnx.dimension)
    ),
    similarity_evaluation=SearchDistanceEvaluation(),
    config=Config(similarity_threshold=0.95),
)`,
        },
      };
  }
}
