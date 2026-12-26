import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HitRateField } from "@/components/calculator/HitRateField";
import {
  importUsage,
  linesFromImport,
  matchModel,
  parseCsv,
  type UsageImport,
} from "@/lib/import-usage";
import { validateDraft } from "@/lib/workload-draft";

const sample = (f: string) => readFileSync(`public/samples/${f}`, "utf8");
const load = (text: string): UsageImport => {
  const r = importUsage(text);
  if (!r.ok) throw new Error(r.message);
  return r.data;
};

describe("sample exports", () => {
  const files = ["langfuse-sample.csv", "helicone-sample.jsonl", "generic-sample.csv"];
  const sources = ["langfuse", "helicone", "generic"];

  it.each(files.map((f, i) => [f, sources[i]]))("%s is read as %s", (f, source) => {
    const d = load(sample(f));
    expect(d.source).toBe(source);
    expect(d.used).toBe(380);
    expect(d.days).toBe(7);
    expect(d.billedUsd).toBeGreaterThan(0);
  });

  it("gives the same workload from all three formats", () => {
    const [a, b, c] = files.map((f) => load(sample(f)).groups);
    expect(b).toEqual(a);
    expect(c).toEqual(a);
  });

  it("leaves out the Langfuse parent spans", () => {
    expect(load(sample("langfuse-sample.csv")).skipped).toBe(38);
  });

  it("turns groups into lines scaled to a month", () => {
    const lines = linesFromImport(load(sample("langfuse-sample.csv")), 7);
    const bot = lines.find((l) => l.label === "support-bot")!;
    expect(bot).toMatchObject({ modelId: "gpt-4o", requestsPerMonth: 771 });
    expect(bot.prefixPct).toBeGreaterThan(50);
    expect(lines.find((l) => l.label === "ticket-tagging")!.taskType).toBe(
      "classification_extraction",
    );
  });
});

describe("cache reads in an export", () => {
  it("are kept as a reference and never turned into a hit rate", () => {
    const [bot] = linesFromImport(load(sample("langfuse-sample.csv")), 7).filter(
      (l) => l.label === "support-bot",
    );
    expect(bot.exportCachedPct).toBeGreaterThan(50);
    expect(bot.cacheHitPct).toBeUndefined();
    const html = renderToStaticMarkup(
      createElement(HitRateField, { id: "x", line: bot, onChange: () => {} }),
    );
    expect(html).toContain(
      `Your export: ${Math.round(bot.exportCachedPct!)}% of input tokens were read from cache`,
    );
    expect(html).toContain("Use my measured rate");
  });
});

describe("imported workloads", () => {
  it.each(["langfuse-sample.csv", "helicone-sample.jsonl", "generic-sample.csv"])(
    "%s passes the form’s own validation, with an id per line",
    (file) => {
      const lines = linesFromImport(load(sample(file)), 7);
      expect(lines.map(validateDraft).filter((r) => !r.ok)).toEqual([]);
      expect(new Set(lines.map((l) => l.id)).size).toBe(lines.length);
    },
  );
});

describe("parsing", () => {
  it("reads quotes, commas and line breaks inside CSV fields", () => {
    expect(parseCsv('a,b\r\n"1,\n""x""",2\n')).toEqual([
      ["a", "b"],
      ['1,\n"x"', "2"],
    ]);
  });

  it("counts a repeated id once", () => {
    const d = load(
      "id,model,input_tokens,output_tokens\n1,gpt-4o,10,5\n1,gpt-4o,10,5\n2,gpt-4o,10,5",
    );
    expect(d).toMatchObject({ used: 2, duplicates: 1 });
  });

  it("keeps missing cost, cache and dates unknown rather than zero", () => {
    const d = load(
      "model,input_tokens,output_tokens,cost_usd,cached_tokens\ngpt-4o,10,5,0.1,3\ngpt-4o,10,5,,",
    );
    expect(d.billedUsd).toBeUndefined();
    expect(d.groups[0].cachedPct).toBeUndefined();
    expect(d.days).toBeUndefined();
  });

  it("never carries prompt or reply text into the result", () => {
    const d = load(
      JSON.stringify([
        {
          request_model: "gpt-4o",
          prompt_tokens: 9,
          completion_tokens: 2,
          requestText: "SECRET",
          request_created_at: "2026-12-01",
        },
      ]),
    );
    expect(JSON.stringify(d)).not.toContain("SECRET");
  });

  it.each(["", "hello", "{broken", "model,foo\ngpt-4o,1"])("explains unreadable input %j", (t) => {
    const r = importUsage(t);
    expect(r.ok).toBe(false);
  });
});

describe("model names", () => {
  it.each([
    ["gpt-4o-2024-08-06", "gpt-4o"],
    ["openai/gpt-4o-mini", "gpt-4o-mini"],
    ["anthropic/claude-opus-5.5", "claude-opus-5-5"],
    ["GPT-4o", "gpt-4o"],
    ["gpt-4o-audio", ""],
    ["our-finetune", ""],
  ])("%s → %j", (name, id) => expect(matchModel(name)).toBe(id));
});
