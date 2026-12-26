import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HERO_WORKLOAD } from "@/content/examples";
import gptcache from "@/data/benchmarks/gptcache.json";
import llmiser from "@/data/benchmarks/llmiser.json";
import llmlingua from "@/data/benchmarks/llmlingua.json";
import { analyzeLine } from "@/engine/analyze";
import { buildPlan, DEFAULT_SETTINGS, type LineLevers, NO_CHANGES } from "@/engine/plan";
import { actionsFor, detailFor, litellmConfig, rankActions, redoPctText } from "@/lib/actions";
import { exactCache, readRequests } from "@/lib/exact-cache";
import { csvCell, planCsv, planJson } from "@/lib/export-plan";
import { parseCsv } from "@/lib/import-usage";
import { trimText } from "@/lib/trim-text";

const all: LineLevers = {
  ...NO_CHANGES,
  hitPct: 10,
  trimTokens: 200,
  prefixCache: true,
  batch: true,
  model: { kind: "needsTesting" },
};
const items = HERO_WORKLOAD.map((line) => ({ line, levers: all }));

describe("trimText", () => {
  it("removes repeats, padding and spare whitespace", () => {
    const rule = "Refunds take six business days after we receive it.";
    const r = trimText(
      `Please note that ${rule}\n\n\n\n${rule}  Ask  support.\n- ${rule}\n- ${rule}`,
    );
    expect(r.text).toBe(`${rule}\n\n${rule} Ask support.\n- ${rule}`);
  });
  it("keeps every number, and code exactly as written", () => {
    const code = "```py\nx  =  1   # please note that\nx  =  1   # please note that\n```";
    expect(trimText(code).text).toBe(code);
    const text = "In order to ship above $80, pay 7.5% within 45 days.";
    expect(trimText(text).text).toBe("To ship above $80, pay 7.5% within 45 days.");
  });
  it("keeps short repeated lines and indentation", () => {
    expect(trimText("- yes\n- no\n- yes\n    indented").text).toBe(
      "- yes\n- no\n- yes\n    indented",
    );
  });
  it("keeps every fact in the benchmark prompts", () => {
    const { tasks } = JSON.parse(readFileSync("benchmarks/workloads/prompts.json", "utf8"));
    const squash = (s: string) => s.toLowerCase().replace(/\s+/g, "");
    for (const t of tasks)
      for (const f of t.facts) expect(squash(trimText(t.text).text)).toContain(squash(f));
  });
});

describe("exactCache", () => {
  const rules = { ignoreCase: true, ignorePunctuation: true };
  it("counts repeats after normalising", () => {
    const r = exactCache(readRequests("How do I pay?\nhow do i  pay\nWhere is it?"), rules);
    expect(r).toMatchObject({ total: 3, hits: 1, top: [{ count: 2 }] });
    expect(
      exactCache(readRequests("A?\na"), { ignoreCase: false, ignorePunctuation: false }).hits,
    ).toBe(0);
  });
  it("never shares an answer between customers", () => {
    const csv = "question,tenant\nMy plan?,a\nMy plan?,b\nMy plan?,a";
    expect(exactCache(readRequests(csv), rules).hits).toBe(1);
  });
  it("handles an empty list", () => {
    expect(exactCache(readRequests("  "), rules)).toMatchObject({ total: 0, hitPct: 0 });
  });
  it("finds the same exact hits as the recorded benchmark", () => {
    const list = gptcache.questions.map((q) => ({ text: q.text, scope: "" }));
    expect(exactCache(list, { ignoreCase: true, ignorePunctuation: false }).hits).toBe(
      gptcache.exactHits,
    );
  });
});

describe("exports", () => {
  it("stops spreadsheet formulas in labels", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("@x")).toBe("'@x");
    expect(csvCell("-1+2")).toBe("'-1+2");
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell(-3)).toBe("-3");
  });
  it("CSV lines, hosting and total add up", () => {
    const plan = buildPlan(items, { cacheFixedUsd: 25, lookupUsdPer1k: 0.01 });
    const rows = parseCsv(planCsv(plan));
    const planned = rows[0].indexOf("Planned USD per month");
    const lines = rows.slice(1, -1).reduce((s, r) => s + Number(r[planned]), 0);
    expect(lines).toBeCloseTo(Number(rows.at(-1)![planned]), 6);
    expect(new Set(rows.map((r) => r.length)).size).toBe(1);
  });
  it("JSON reports untested quality as null", () => {
    const j = JSON.parse(planJson(buildPlan(items), DEFAULT_SETTINGS, "v"));
    expect(j.lines[0].qualityEvidence).toBeNull();
    expect(j.totals.todayUsd - j.totals.plannedUsd).toBeCloseTo(j.totals.savedUsd);
  });
  it("LiteLLM config names each model once, reads keys from the environment, quotes labels", () => {
    const evil = [{ ...items[0], line: { ...items[0].line, label: 'x"\n- bad: 1' } }, ...items];
    const yaml = litellmConfig(evil);
    const names = [...yaml.matchAll(/model_name: (.+)/g)].map((m) => m[1]);
    expect(new Set(names).size).toBe(names.length);
    expect(yaml).toContain("os.environ/");
    expect(yaml).not.toMatch(/^- bad/m);
  });
});

describe("actions", () => {
  const line = HERO_WORKLOAD[1];
  const actions = actionsFor(analyzeLine(line), line, all, DEFAULT_SETTINGS);
  it("costs each action on its own and ranks them", () => {
    const ranked = rankActions(actions);
    expect(ranked.length).toBeGreaterThan(2);
    for (const a of ranked) expect(a.aloneMicros).not.toBe(0);
  });
  it("gives every action math, assumptions, a test and a recipe", () => {
    for (const a of actions) {
      const d = detailFor(a, line, all, DEFAULT_SETTINGS);
      for (const part of [d.math, d.assumptions, d.test]) expect(part.length).toBeGreaterThan(0);
      expect(d.recipe.code + d.math.join()).not.toMatch(/undefined|NaN/);
    }
  });
});

describe("test steps", () => {
  it("replay real traces for every model and cache change, in three or four lines", () => {
    const seen = new Set<string>();
    const optIn = { ...HERO_WORKLOAD[0], modelId: "claude-opus-5-5" };
    for (const line of [...HERO_WORKLOAD, optIn])
      for (const a of actionsFor(analyzeLine(line), line, all, DEFAULT_SETTINGS)) {
        if (!["model", "prefixCache", "responseCache"].includes(a.lever)) continue;
        seen.add(a.lever);
        const { test } = detailFor(a, line, all, DEFAULT_SETTINGS);
        expect([3, 4]).toContain(test.length);
        const text = test.join(" ");
        for (const word of ["production traces", "cost", "JSON or schema", "latency", "fallback"])
          expect(text, `${a.lever}: ${word}`).toContain(word);
      }
    expect(seen.size).toBe(3);
  });
});

describe("break-even redo rate in the copy", () => {
  const line = HERO_WORKLOAD[0];
  const actions = actionsFor(analyzeLine(line), line, all, DEFAULT_SETTINGS);
  it("is on every model change that saves money, and in both exports", () => {
    const models = actions.filter((a) => a.lever === "model" && a.aloneMicros > 0);
    expect(models.length).toBeGreaterThan(0);
    for (const a of models)
      expect(detailFor(a, line, all, DEFAULT_SETTINGS).assumptions.join()).toMatch(
        /still saves money until [\d.]+% of calls have to be redone on /,
      );
    const plan = buildPlan(items);
    const pct = JSON.parse(planJson(plan, DEFAULT_SETTINGS, "v")).lines[0].breakEvenRedoPct;
    expect(pct).toBeGreaterThan(0);
    const rows = parseCsv(planCsv(plan));
    expect(Number(rows[1][rows[0].indexOf("Model change saves until redone %")])).toBe(pct);
  });
  it("rounds down, so it never promises more than the plan", () => {
    expect([49.99, 9.99, 0.04].map(redoPctText)).toEqual(["49%", "9.9%", "less than 0.1%"]);
  });
});

describe("the prefix-cache action names its hit rate", () => {
  const notes = (cacheHitPct?: number) => {
    const line = { ...HERO_WORKLOAD[0], modelId: "claude-opus-5-5", cacheHitPct };
    const a = actionsFor(analyzeLine(line), line, all, DEFAULT_SETTINGS).find(
      (x) => x.lever === "prefixCache",
    )!;
    return detailFor(a, line, all, DEFAULT_SETTINGS).assumptions.join(" ");
  };
  it("as assumed, entered or capped", () => {
    expect(notes()).toContain("We assumed that from your volume");
    expect(notes(50)).toContain("50% of repeated tokens are read from cache, the rate you entered");
    expect(notes(95)).toContain("You entered 95%, and we never count on more than 90%");
  });
});

describe("benchmark numbers quoted in the copy match the receipts", () => {
  const at = (t: number) => gptcache.sweep.find((s) => s.threshold === t)!;
  const sums = (rate: number, keep = false) => {
    const run = llmlingua.runs.find((r) => r.targetRate === rate && r.keepNegations === keep)!;
    const sum = (f: (t: (typeof run.tasks)[number]) => number) =>
      run.tasks.reduce((s, t) => s + f(t), 0);
    return [
      sum((t) => t.facts - t.lost.length),
      sum((t) => t.facts),
      sum((t) => t.negationsKept),
      sum((t) => t.negations),
    ];
  };
  it("GPTCache: 9 of 31 wrong at 0.8, 0 of 13 at 0.95", () => {
    expect([at(0.8).falseHits, at(0.8).hits, at(0.95).falseHits, at(0.95).hits]).toEqual([
      9, 31, 0, 13,
    ]);
  });
  it("LLMLingua-2 at 65%: all 51 facts, 3 of 13 negations lost unless forced to stay", () => {
    expect(sums(0.65)).toEqual([51, 51, 10, 13]);
    expect(sums(0.65, true)).toEqual([51, 51, 13, 13]);
  });
  it("LLMiser: Word and web keep headings and tables, PDF keeps text only", () => {
    expect(
      llmiser.documents.map((d) => [d.headingsKept, d.tableRowsKept, d.factsLost.length]),
    ).toEqual([
      [3, 4, 0],
      [0, 0, 0],
      [3, 4, 0],
    ]);
  });
});
