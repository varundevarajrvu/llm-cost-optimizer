"use client";

import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { PRESETS } from "@/content/presets";
import {
  buildPlan,
  DEFAULT_SETTINGS,
  type LineLevers,
  NO_CHANGES,
  NO_WHAT_IF,
  type Plan,
  type PlanSettings,
  scaleLine,
  type WhatIf,
} from "@/engine/plan";
import type { WorkloadLine } from "@/engine/types";
import type { UsageSource } from "@/lib/import-usage";
import {
  deserializeDrafts,
  type DraftLine,
  type FieldErrors,
  serializeDrafts,
  STORAGE_KEY,
  validateDraft,
} from "@/lib/workload-draft";

/** Everything the workspace remembers, kept only in this browser. */

const PLAN_KEY = "lco:v2:plan";

export type Tab = "workload" | "plan" | "compress" | "cache" | "gpu";
export const TABS: { id: Tab; label: string }[] = [
  { id: "workload", label: "Workload" },
  { id: "plan", label: "Savings plan" },
  { id: "compress", label: "Shorter prompts" },
  { id: "cache", label: "Response cache" },
  { id: "gpu", label: "Own GPU" },
];

export interface ImportNote {
  source: UsageSource;
  days: number;
  used: number;
  duplicates: number;
  skipped: number;
  /** What the export says was billed, scaled to 30 days. null = the export has no cost. */
  billedMonthlyUsd: number | null;
}

export type Scenario = "safe" | "lowRisk" | "needsTesting" | "custom";

/** Settings that turn on everything up to a level of risk. */
export const SCENARIO_LEVERS: Record<Exclude<Scenario, "custom">, Partial<LineLevers>> = {
  safe: { prefixCache: true, batch: true, model: { kind: "keep" } },
  lowRisk: { prefixCache: true, batch: true, model: { kind: "lowRisk" } },
  needsTesting: { prefixCache: true, batch: true, model: { kind: "needsTesting" } },
};

export const START_LEVERS: LineLevers = { ...NO_CHANGES, ...SCENARIO_LEVERS.safe };

const pct = z.number().min(0).max(100);
const QualitySchema = z.object({
  requiredPct: pct,
  currentPct: pct.optional(),
  candidatePct: pct.optional(),
  sampleSize: z.number().min(0).optional(),
});
const LeversSchema = z.object({
  hitPct: z.number().min(0).max(95),
  trimTokens: z.number().min(0),
  model: z.union([
    z.object({ kind: z.enum(["keep", "lowRisk", "needsTesting"]) }),
    z.object({ kind: z.literal("model"), modelId: z.string() }),
  ]),
  prefixCache: z.boolean(),
  batch: z.boolean(),
  escalationPct: pct,
  quality: QualitySchema.optional(),
});
const StoredPlan = z.object({
  levers: z.record(z.string(), LeversSchema),
  settings: z.object({ cacheFixedUsd: z.number().min(0), lookupUsdPer1k: z.number().min(0) }),
  minSavingUsd: z.number().min(0),
});

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // private mode or storage switched off
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The page still works; it just won't be remembered.
  }
}

const SAMPLE = PRESETS[0].lines;

function initial() {
  const params = new URLSearchParams(window.location.search);
  const wantsSample = params.get("start") === "sample";
  const hash = window.location.hash.slice(1);
  const saved = deserializeDrafts(read(STORAGE_KEY)) ?? [];
  const drafts: DraftLine[] = wantsSample ? SAMPLE : saved;
  let plan: z.infer<typeof StoredPlan> | null = null;
  if (!wantsSample) {
    try {
      plan = StoredPlan.safeParse(JSON.parse(read(PLAN_KEY) ?? "null")).data ?? null;
    } catch {
      plan = null;
    }
  }
  const tab = TABS.find((t) => t.id === hash)?.id;
  return {
    drafts,
    levers: (plan?.levers ?? {}) as Record<string, LineLevers>,
    settings: plan?.settings ?? DEFAULT_SETTINGS,
    minSavingUsd: plan?.minSavingUsd ?? 10,
    /** Looking at the sample while a workload of your own is saved: nothing is written over it. */
    hasOwn: wantsSample && saved.some((d) => !SAMPLE.some((s) => s.id === d.id)),
    tab: (tab ?? (wantsSample ? "plan" : "workload")) as Tab,
  };
}

export interface Workspace {
  drafts: DraftLine[];
  lines: WorkloadLine[];
  errors: FieldErrors[];
  valid: boolean;
  levers: Record<string, LineLevers>;
  settings: PlanSettings;
  minSavingUsd: number;
  whatIf: WhatIf;
  importNote: ImportNote | null;
  plan: Plan | null;
  /** Today's bill for the workload as entered, before any what-if. */
  baseline: Plan | null;
  tab: Tab;
  setTab: (t: Tab) => void;
  setDrafts: (d: DraftLine[], note?: ImportNote | null) => void;
  setLever: (lineId: string, patch: Partial<LineLevers>) => void;
  setAll: (patch: Partial<LineLevers>) => void;
  setSettings: (s: PlanSettings) => void;
  setMinSavingUsd: (n: number) => void;
  setWhatIf: (w: WhatIf) => void;
  reset: () => void;
  /** Set while the sample is open on top of a saved workload; brings that workload back. */
  returnToOwn: (() => void) | null;
}

export function useWorkspace(): Workspace {
  const [start] = useState(initial);
  const [drafts, setDraftState] = useState(start.drafts);
  const [levers, setLevers] = useState(start.levers);
  const [settings, setSettings] = useState<PlanSettings>(start.settings);
  const [minSavingUsd, setMinSavingUsd] = useState(start.minSavingUsd);
  const [whatIf, setWhatIf] = useState<WhatIf>(NO_WHAT_IF);
  const [importNote, setImportNote] = useState<ImportNote | null>(null);
  const [tab, setTabState] = useState<Tab>(start.tab);

  const [keepOwn, setKeepOwn] = useState(start.hasOwn);

  // The sample link has done its job; without it a reload keeps later edits.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("start"))
      window.history.replaceState(null, "", `${window.location.pathname}#${start.tab}`);
  }, [start.tab]);
  useEffect(() => {
    if (drafts.length > 0 && !keepOwn) write(STORAGE_KEY, serializeDrafts(drafts));
  }, [drafts, keepOwn]);
  useEffect(() => {
    if (keepOwn) return;
    write(PLAN_KEY, JSON.stringify({ levers, settings, minSavingUsd }));
  }, [levers, settings, minSavingUsd, keepOwn]);
  useEffect(() => {
    const onHash = () => {
      const t = TABS.find((x) => x.id === window.location.hash.slice(1));
      if (t) setTabState(t.id);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const { lines, errors } = useMemo(() => {
    const results = drafts.map(validateDraft);
    return {
      lines: results.flatMap((r) => (r.ok ? [r.line] : [])),
      errors: results.map((r) => (r.ok ? {} : r.errors)),
    };
  }, [drafts]);
  const valid = drafts.length > 0 && lines.length === drafts.length;

  const baseline = useMemo(
    () => (lines.length ? buildPlan(lines.map((line) => ({ line, levers: NO_CHANGES }))) : null),
    [lines],
  );
  const plan = useMemo(
    () =>
      valid
        ? buildPlan(
            lines.map((l) => ({
              line: scaleLine(l, whatIf),
              levers: levers[l.id] ?? START_LEVERS,
            })),
            settings,
          )
        : null,
    [valid, lines, levers, settings, whatIf],
  );

  const setTab = (t: Tab) => {
    setTabState(t);
    window.history.replaceState(null, "", `${window.location.pathname}#${t}`);
  };

  return {
    drafts,
    lines,
    errors,
    valid,
    levers,
    settings,
    minSavingUsd,
    whatIf,
    importNote,
    plan,
    baseline,
    tab,
    setTab,
    setDrafts: (d, note) => {
      setDraftState(d);
      setKeepOwn(false);
      if (note !== undefined) setImportNote(note);
    },
    setLever: (id, patch) =>
      setLevers((all) => ({ ...all, [id]: { ...START_LEVERS, ...all[id], ...patch } })),
    setAll: (patch) =>
      setLevers((all) =>
        Object.fromEntries(lines.map((l) => [l.id, { ...START_LEVERS, ...all[l.id], ...patch }])),
      ),
    setSettings,
    setMinSavingUsd,
    setWhatIf,
    reset: () => {
      try {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(PLAN_KEY);
        localStorage.removeItem("lco:v1:result");
      } catch {
        // nothing stored
      }
      setDraftState([]);
      setKeepOwn(false);
      setLevers({});
      setSettings(DEFAULT_SETTINGS);
      setMinSavingUsd(10);
      setWhatIf(NO_WHAT_IF);
      setImportNote(null);
      setTab("workload");
    },
    returnToOwn: keepOwn ? () => window.location.reload() : null,
  };
}

/** Which preset the current switches match, if any. */
export function scenarioOf(levers: LineLevers[]): Scenario {
  for (const key of ["safe", "lowRisk", "needsTesting"] as const) {
    const want = SCENARIO_LEVERS[key];
    if (
      levers.every(
        (l) =>
          l.model.kind === want.model!.kind &&
          l.prefixCache &&
          l.batch &&
          l.hitPct === 0 &&
          l.trimTokens === 0,
      )
    )
      return key;
  }
  return "custom";
}
