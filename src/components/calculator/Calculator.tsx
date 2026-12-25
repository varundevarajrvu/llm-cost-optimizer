"use client";

import { Plus } from "lucide-react";
import dynamic from "next/dynamic";
import { AnimatePresence, LayoutGroup, motion, useInView } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { analyzeWorkload } from "@/engine/analyze";
import { DEFAULT_CATALOG } from "@/engine/catalog";
import { currentCostMicros } from "@/engine/cost";
import { formatUsd } from "@/engine/money";
import type { WorkloadLine, WorkloadResult } from "@/engine/types";
import { api } from "@/lib/api-client";
import {
  afterFailedIntake,
  blockingSummary,
  defaultLine,
  deserializeDrafts,
  type DraftLine,
  type FieldErrors,
  KEPT_PREVIOUS_NOTE,
  newLineId,
  serializeDrafts,
  STORAGE_KEY,
  validateDraft,
} from "@/lib/workload-draft";
import { PRESETS } from "@/content/presets";
import { LeadForm } from "../results/LeadForm";
import { PriceAlertForm } from "../results/PriceAlertForm";
import { ShareBar } from "../results/ShareBar";
import { ReportLinker, reportKey } from "@/lib/report-link";
import { Button, Card, cx } from "../ui";
import { IntakePanel } from "./IntakePanel";

// Results (chart, per-line breakdown, explanations) are only needed after the first Calculate.
const ResultsView = dynamic(() => import("../results/ResultsView").then((m) => m.ResultsView), {
  loading: () => <div aria-hidden className="h-96 animate-pulse rounded-[10px] bg-line/40" />,
});
import { LineCard } from "./LineCard";

type Mode = "plain" | "manual";
type Notice = { tone: "info" | "warn"; text: string } | null;

interface CalculatorProps {
  aiEnabled: boolean;
  sharingEnabled: boolean;
}

const EASE = [0.22, 1, 0.36, 1] as const;

/** Results aren't stored, only the fact they were showing and their share link. */
const RESULT_KEY = "lco:v1:result";
interface SavedResult {
  report: { id: string; url: string } | null;
  /** What the link was made for (lines + name setting), so an edited form never reuses it. */
  key: string | null;
}
function readSavedResult(raw: string | null): SavedResult | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SavedResult>;
    const r = parsed.report;
    const report =
      r && typeof r.id === "string" && typeof r.url === "string" ? { id: r.id, url: r.url } : null;
    return { report, key: typeof parsed.key === "string" ? parsed.key : null };
  } catch {
    return null;
  }
}

export function Calculator({ aiEnabled, sharingEnabled }: CalculatorProps) {
  const [mode, setMode] = useState<Mode>(aiEnabled ? "plain" : "manual");
  const [lines, setLines] = useState<DraftLine[]>(() => PRESETS[0].lines.map((l) => ({ ...l })));
  const [errors, setErrors] = useState<Record<string, FieldErrors>>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [plainSeed, setPlainSeed] = useState({ key: 0, text: "" });
  const [result, setResult] = useState<WorkloadResult | null>(null);
  const [calculatedLines, setCalculatedLines] = useState<WorkloadLine[] | null>(null);
  // A public report exists only once someone asks for a link or an email (see report-link.ts).
  const [report, setReport] = useState<{ id: string; url: string; key: string } | null>(null);
  const [hideNames, setHideNames] = useState(true);
  const [linker] = useState(() => new ReportLinker(api.report));
  const [shareStatus, setShareStatus] = useState<string>();
  const [undo, setUndo] = useState<{ line: DraftLine; index: number } | null>(null);
  const loaded = useRef(false);
  // Whether the user has changed the lines since they last came from a preset or the AI.
  const edited = useRef(false);
  // Set when a failed parse should move focus to its message once it renders.
  const focusNotice = useRef(false);
  const resultsRef = useRef<HTMLDivElement>(null);
  const focusLineId = useRef<string | null>(null);
  const formRef = useRef<HTMLDivElement>(null);
  // The mobile action bar belongs to the form: only show it while the form is on screen.
  const formInView = useInView(formRef, { amount: 0.05 });

  // Restore saved form after hydration (reading storage during render would mismatch the server HTML).
  // If the user had calculated, bring the results (and share link) back too: they're recomputed
  // from the saved lines, so a reload never shows numbers the inputs don't produce.
  useEffect(() => {
    let saved: DraftLine[] | null = null;
    let last: SavedResult | null = null;
    try {
      saved = deserializeDrafts(window.localStorage.getItem(STORAGE_KEY));
      last = readSavedResult(window.localStorage.getItem(RESULT_KEY));
    } catch {
      saved = null;
    }
    loaded.current = true;
    if (!saved) return;
    // Saved lines are the user's own work: never clear them on a failed parse, and show them
    // rather than an empty plain-English box.
    edited.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from storage
    setMode("manual");
    setLines(saved);
    if (!last) return;
    const valid = saved.map((l) => validateDraft(l));
    if (!valid.every((v) => v.ok)) return;
    const restored = valid.map((v) => (v.ok ? v.line : null)).filter((l) => l !== null);
    setResult(analyzeWorkload(restored));
    setCalculatedLines(restored);
    const key = reportKey(restored, true);
    if (last.report && last.key === key) {
      linker.seed(key, last.report);
      setReport({ ...last.report, key });
    }
  }, [linker]);

  // Remember that results are showing (and their share link) so a reload keeps them.
  useEffect(() => {
    if (!loaded.current) return;
    try {
      if (result) {
        const saved: SavedResult = {
          report: report ? { id: report.id, url: report.url } : null,
          key: report?.key ?? null,
        };
        window.localStorage.setItem(RESULT_KEY, JSON.stringify(saved));
      } else window.localStorage.removeItem(RESULT_KEY);
    } catch {
      // Storage blocked: results just won't survive a reload.
    }
  }, [result, report, calculatedLines]);

  useEffect(() => {
    if (!loaded.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, serializeDrafts(lines));
    } catch {
      // Storage full or blocked (private mode): the form still works, it just won't persist.
    }
  }, [lines]);

  // Focus the first input of a newly added line.
  useEffect(() => {
    if (!focusLineId.current) return;
    const el = document.getElementById(`${focusLineId.current}-label`);
    focusLineId.current = null;
    el?.focus();
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [lines.length]);

  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 5000);
    return () => clearTimeout(t);
  }, [undo]);

  const stale = useMemo(() => {
    if (!calculatedLines) return false;
    const now = lines.map((l) => validateDraft(l));
    return (
      now.length !== calculatedLines.length ||
      now.some((v, i) => !v.ok || JSON.stringify(v.line) !== JSON.stringify(calculatedLines[i]))
    );
  }, [lines, calculatedLines]);

  const blocking = useMemo(
    () => blockingSummary(lines.map((l) => errors[l.id] ?? {})),
    [lines, errors],
  );

  const liveEstimate = useMemo(
    () =>
      lines.reduce((sum, l) => {
        const v = validateDraft(l);
        return v.ok ? sum + currentCostMicros(DEFAULT_CATALOG, v.line) : sum;
      }, 0),
    [lines],
  );

  const updateLine = useCallback((id: string, patch: Partial<DraftLine>) => {
    edited.current = true;
    setLines((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;
        // Editing a value the AI guessed means the user has now checked it.
        const inferred = { ...l.inferred };
        for (const key of Object.keys(patch)) delete inferred[key as keyof typeof inferred];
        return { ...l, ...patch, inferred };
      }),
    );
    setErrors((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev[id] };
      for (const key of Object.keys(patch)) delete next[key as keyof FieldErrors];
      return { ...prev, [id]: next };
    });
  }, []);

  function addLine() {
    const line = defaultLine({
      id: newLineId(),
      label: `Workload ${lines.length + 1}`,
      requestsPerMonth: 10_000,
      prefixPct: 30,
    });
    focusLineId.current = line.id;
    edited.current = true;
    setLines((prev) => [...prev, line]);
  }

  function duplicateLine(index: number) {
    const src = lines[index];
    const copy = { ...src, id: newLineId(), label: `${src.label} (copy)`.slice(0, 60) };
    focusLineId.current = copy.id;
    edited.current = true;
    setLines((prev) => [...prev.slice(0, index + 1), copy, ...prev.slice(index + 1)]);
  }

  function removeLine(index: number) {
    edited.current = true;
    setUndo({ line: lines[index], index });
    setLines((prev) => prev.filter((_, i) => i !== index));
  }

  function restoreLine() {
    if (!undo) return;
    setLines((prev) => [...prev.slice(0, undo.index), undo.line, ...prev.slice(undo.index)]);
    setUndo(null);
  }

  async function calculate() {
    const checked = lines.map((l) => ({ id: l.id, v: validateDraft(l) }));
    const nextErrors: Record<string, FieldErrors> = {};
    for (const { id, v } of checked) if (!v.ok) nextErrors[id] = v.errors;
    setErrors(nextErrors);

    const firstBad = checked.find((c) => !c.v.ok);
    if (firstBad && !firstBad.v.ok) {
      const field = Object.keys(firstBad.v.errors)[0];
      const el = document.getElementById(`${firstBad.id}-${field}`);
      // Centre it first so the sticky header can't cover it, then focus without a second jump.
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.focus({ preventScroll: true });
      return;
    }

    const valid = checked.map((c) => (c.v.ok ? c.v.line : null)).filter((l) => l !== null);
    setResult(analyzeWorkload(valid));
    setCalculatedLines(valid);
    setShareStatus(undefined);
    requestAnimationFrame(() =>
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
    // Nothing is stored here. A public report is created only when someone asks for a link or
    // an email (ensureReport), as the FAQ promises.
  }

  /** The public link for the calculated lines, created on first use and reused after that. */
  async function ensureReport(): Promise<{ id: string; url: string } | null> {
    if (!calculatedLines) return null;
    const res = await linker.ensure(calculatedLines, hideNames);
    if (!res.ok) {
      setShareStatus(res.message);
      return null;
    }
    setShareStatus(undefined);
    setReport({ ...res.ref, key: reportKey(calculatedLines, hideNames) });
    return res.ref;
  }

  // Only show a link made for exactly what's on screen now (lines and the name setting).
  const shareKey = calculatedLines ? reportKey(calculatedLines, hideNames) : null;
  const currentReport = report && report.key === shareKey ? report : null;

  function loadPreset(id: string) {
    const preset = PRESETS.find((p) => p.id === id);
    if (!preset) return;
    // On the plain-English tab a preset fills the description; on the form it fills the lines.
    if (mode === "plain") {
      setPlainSeed((s) => ({ key: s.key + 1, text: preset.description }));
      return;
    }
    setLines(preset.lines.map((l) => ({ ...l, id: newLineId() })));
    edited.current = false;
    setErrors({});
    setNotice(null);
  }

  function handleExtracted(extracted: DraftLine[], repaired: number) {
    setLines(extracted);
    edited.current = false;
    setErrors({});
    setMode("manual");
    setNotice({
      tone: "info",
      text:
        repaired > 0
          ? "Check these values before we calculate. Some couldn’t be read and were set to defaults (marked inferred)."
          : "Check these values before we calculate. Anything marked inferred was guessed from your description.",
    });
  }

  function handleFailed(message: string) {
    const next = afterFailedIntake(lines, edited.current);
    setLines(next.lines);
    setErrors({});
    setMode("manual");
    setNotice({
      tone: "warn",
      text: next.keptPrevious ? `${message} ${KEPT_PREVIOUS_NOTE}` : message,
    });
    focusNotice.current = true;
  }

  // The same one-click starting points on both tabs.
  const presetRow = (
    <div className="flex flex-wrap items-center gap-2 text-[15px]">
      <span className="text-muted">Start from:</span>
      {PRESETS.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => loadPreset(p.id)}
          className="min-h-11 rounded-full border border-line bg-surface px-4 text-[15px] text-ink hover:border-accent"
        >
          {p.label}
        </button>
      ))}
    </div>
  );

  const modelIds = [...new Set(lines.map((l) => l.modelId).filter(Boolean))];

  return (
    <div className="flex flex-col gap-10">
      <Card ref={formRef} className="scroll-mt-24 p-5 sm:p-8">
        {aiEnabled && <ModeTabs mode={mode} onChange={setMode} />}

        {/* Both panels share one grid cell, so switching tabs crossfades instead of blanking. */}
        <div className={`grid ${aiEnabled ? "mt-6" : ""}`}>
          <AnimatePresence initial={false}>
            <motion.div
              key={mode}
              className="[grid-area:1/1]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, pointerEvents: "none" }}
              transition={{ duration: 0.18 }}
              role={aiEnabled ? "tabpanel" : undefined}
              id={`panel-${mode}`}
              aria-labelledby={aiEnabled ? `tab-${mode}` : undefined}
            >
              {mode === "plain" ? (
                <div className="flex flex-col gap-6">
                  {aiEnabled && presetRow}
                  <IntakePanel
                    key={plainSeed.key}
                    defaultText={plainSeed.text}
                    enabled={aiEnabled}
                    onExtracted={handleExtracted}
                    onFailed={handleFailed}
                  />
                </div>
              ) : (
                <div className="flex flex-col gap-8">
                  {presetRow}
                  {notice && (
                    <p
                      role="status"
                      aria-live="polite"
                      tabIndex={-1}
                      ref={(el) => {
                        // A failed parse lands here: move focus to the explanation once shown.
                        if (el && focusNotice.current) {
                          focusNotice.current = false;
                          el.focus();
                        }
                      }}
                      className={cx(
                        "rounded-[10px] border p-3 text-sm",
                        notice.tone === "warn"
                          ? "border-warn/30 bg-[#fbf0dc] text-ink"
                          : "border-accent/30 bg-accent-soft/60 text-ink",
                      )}
                    >
                      {notice.text}
                    </p>
                  )}
                  <LayoutGroup>
                    <AnimatePresence initial={false}>
                      {lines.map((line, i) => (
                        <motion.div
                          key={line.id}
                          layout
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.22, ease: EASE }}
                        >
                          <LineCard
                            line={line}
                            index={i}
                            errors={errors[line.id]}
                            canRemove={lines.length > 1}
                            onChange={(patch) => updateLine(line.id, patch)}
                            onRemove={() => removeLine(i)}
                            onDuplicate={() => duplicateLine(i)}
                          />
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </LayoutGroup>
                  {/* Says why Calculate didn't run; clears itself as the fields are fixed. */}
                  <p
                    role="status"
                    aria-live="polite"
                    className={cx("text-[15px] font-medium text-danger", !blocking && "sr-only")}
                  >
                    {blocking}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={addLine}
                      disabled={lines.length >= 20}
                    >
                      <Plus size={16} aria-hidden /> Add another workload
                    </Button>
                    <Button type="button" onClick={calculate} className="hidden sm:inline-flex">
                      Calculate savings
                    </Button>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </Card>

      {/* Mobile: live estimate and the main action stay in reach. */}
      {mode === "manual" && formInView && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur sm:hidden">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-muted">
              Current spend{" "}
              <span className="num block text-base font-semibold text-ink">
                ~{formatUsd(liveEstimate, { cents: false })}/mo
              </span>
            </p>
            <Button type="button" onClick={calculate}>
              See savings
            </Button>
          </div>
        </div>
      )}

      {undo && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-40 flex -translate-x-1/2 items-center gap-4 rounded-[10px] bg-ink px-4 py-3 text-sm text-white shadow-soft sm:bottom-6"
        >
          Removed &ldquo;{undo.line.label}&rdquo;
          <button
            type="button"
            onClick={restoreLine}
            className="font-semibold text-accent-soft underline"
          >
            Undo
          </button>
        </div>
      )}

      <div ref={resultsRef} className="scroll-mt-20">
        {result && (
          <section aria-labelledby="results-heading" className="flex flex-col gap-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 id="results-heading" className="font-display text-3xl text-ink">
                Your results
              </h2>
            </div>
            {stale && (
              <div
                role="status"
                className="sticky top-16 z-20 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-warn/40 bg-[#fbf0dc] px-4 py-3 text-sm text-ink shadow-soft"
              >
                Out of date: you’ve changed the inputs since these numbers were calculated.
                <Button type="button" onClick={calculate}>
                  Recalculate
                </Button>
              </div>
            )}
            <div
              className={cx(
                "transition-opacity duration-200",
                stale && "pointer-events-none select-none opacity-35",
              )}
              aria-hidden={stale || undefined}
            >
              <ResultsView
                result={result}
                inputs={calculatedLines ?? undefined}
                efficientSlot={sharingEnabled ? <PriceAlertForm modelIds={modelIds} /> : undefined}
                meterlineSlot={
                  <a
                    href={sharingEnabled ? "#save-report" : "#faq"}
                    className="inline-flex min-h-12 items-center rounded-[10px] bg-accent px-6 text-lg font-semibold text-white hover:bg-accent-hover"
                  >
                    Book a 15-min call
                  </a>
                }
              />
            </div>
            {sharingEnabled && (
              <>
                <Card className="flex flex-col gap-4 p-5 sm:p-6">
                  <h3 className="text-sm font-semibold text-ink">Share this report</h3>
                  <label className="flex min-h-11 items-center gap-2 text-sm text-ink">
                    <input
                      type="checkbox"
                      checked={hideNames}
                      onChange={(e) => setHideNames(e.target.checked)}
                      className="size-4 accent-[var(--accent)]"
                    />
                    Hide line names on the public page
                  </label>
                  <ShareBar
                    url={currentReport?.url ?? null}
                    getUrl={async () => (await ensureReport())?.url ?? null}
                    monthlySavingsMicros={result.totals.monthlySavingsMicros}
                    status={shareStatus}
                  />
                </Card>
                <Card id="save-report" className="scroll-mt-24 p-5 sm:p-6">
                  <h3 className="text-sm font-semibold text-ink">
                    {result.highSavings
                      ? "Save the report, or talk to Meterline"
                      : "Email me this report"}
                  </h3>
                  <p className="mb-4 mt-1 text-sm text-muted">
                    {result.highSavings
                      ? "Get the link in your inbox. Tick the box below and Meterline will reach out about committed capacity."
                      : "Get a link to this report in your inbox, so you can come back to it."}
                  </p>
                  <LeadBlock
                    getReportId={async () => (await ensureReport())?.id ?? null}
                    highSavings={result.highSavings}
                  />
                </Card>
              </>
            )}
          </section>
        )}
      </div>
      <div className="h-16 sm:hidden" aria-hidden />
    </div>
  );
}

function LeadBlock({
  getReportId,
  highSavings,
}: {
  getReportId: () => Promise<string | null>;
  highSavings: boolean;
}) {
  // Never pre-ticked: asking for a sales call has to be the visitor's own choice.
  const [wantsCall, setWantsCall] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      {highSavings && (
        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={wantsCall}
            onChange={(e) => setWantsCall(e.target.checked)}
            className="size-4 accent-[var(--accent)]"
          />
          Yes, I’d like a 15-minute call with Meterline about committed capacity
        </label>
      )}
      <LeadForm
        getReportId={getReportId}
        wantsCall={wantsCall}
        submitLabel={wantsCall ? "Send report and book a call" : "Email me this report"}
      />
    </div>
  );
}

const TABS: { id: Mode; label: string }[] = [
  { id: "plain", label: "Plain English" },
  { id: "manual", label: "Line by line" },
];

/** Accessible tabs: arrow keys move between them, sliding underline shows the active one. */
function ModeTabs({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = mode === "plain" ? "manual" : "plain";
    onChange(next);
    document.getElementById(`tab-${next}`)?.focus();
  }
  return (
    <div
      role="tablist"
      aria-label="How to enter your workload"
      className="flex gap-6 border-b border-line"
      onKeyDown={onKeyDown}
    >
      {TABS.map((t) => {
        const active = mode === t.id;
        return (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            role="tab"
            type="button"
            aria-selected={active}
            aria-controls={`panel-${t.id}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.id)}
            className={cx(
              "relative -mb-px flex min-h-11 items-end pb-3 text-sm font-medium transition-colors",
              active ? "text-ink" : "text-muted hover:text-ink",
            )}
          >
            {t.label}
            {active && (
              <motion.span
                layoutId="tab-indicator"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-accent"
                transition={{ type: "spring", stiffness: 400, damping: 35 }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
