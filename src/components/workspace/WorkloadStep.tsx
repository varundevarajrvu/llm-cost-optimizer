"use client";

import { FileUp, PencilLine, Plus, Sparkles } from "lucide-react";
import { useState } from "react";
import { PRESETS } from "@/content/presets";
import { defaultLine, type DraftLine, newLineId } from "@/lib/workload-draft";
import { IntakePanel } from "../calculator/IntakePanel";
import { LineCard } from "../calculator/LineCard";
import { Button, Card } from "../ui";
import { Baseline } from "./Baseline";
import { ImportPanel } from "./ImportPanel";
import type { Workspace } from "./state";

type Way = "quick" | "import" | "describe";
const MAX_LINES = 20;

export function WorkloadStep({ ws, aiEnabled }: { ws: Workspace; aiEnabled: boolean }) {
  const [way, setWay] = useState<Way | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Errors show once the user has tried to move on or left a field wrong, not on a blank form.
  const [tried, setTried] = useState(false);
  const { drafts } = ws;

  const ways = [
    { id: "quick" as const, icon: PencilLine, title: "Enter it", body: "Model, volume and length" },
    {
      id: "import" as const,
      icon: FileUp,
      title: "Import usage",
      body: "Langfuse, Helicone or CSV",
    },
    ...(aiEnabled
      ? [
          {
            id: "describe" as const,
            icon: Sparkles,
            title: "Describe it",
            body: "In a sentence or two",
          },
        ]
      : []),
  ];

  function choose(w: Way) {
    setNotice(null);
    setWay(w);
    if (w === "quick" && drafts.length === 0) ws.setDrafts([defaultLine()], null);
  }

  const picker = (
    <div className={`grid gap-3 ${ways.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
      {ways.map((w) => (
        <button
          key={w.id}
          type="button"
          onClick={() => choose(w.id)}
          aria-pressed={way === w.id}
          className="lift flex items-start gap-3 rounded-control border border-line bg-surface p-4 text-left hover:border-accent/60 aria-pressed:border-accent aria-pressed:bg-accent-soft"
        >
          <w.icon aria-hidden size={20} className="mt-0.5 shrink-0 text-accent" />
          <span>
            <span className="block font-medium">{w.title}</span>
            <span className="block text-sm text-muted">{w.body}</span>
          </span>
        </button>
      ))}
    </div>
  );
  const panel =
    way === "import" ? (
      <Card className="p-5 sm:p-6">
        <ImportPanel
          onImport={(lines, note) => {
            ws.setDrafts(lines, note);
            setWay(null);
            setNotice("Imported. Check anything marked “check” before you rely on the totals.");
          }}
        />
      </Card>
    ) : way === "describe" ? (
      <Card className="p-5 sm:p-6">
        <IntakePanel
          enabled={aiEnabled}
          onExtracted={(lines) => {
            ws.setDrafts(lines, null);
            setWay(null);
            setNotice("Here’s what we read. Check anything marked “check”.");
          }}
          onFailed={setNotice}
        />
      </Card>
    ) : null;

  if (drafts.length === 0) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-5 py-6">
        <h2 className="font-display text-3xl">Where should we start?</h2>
        <p className="-mt-2 max-w-[60ch] text-muted">
          You’ll get a ranked list of changes with the saving, risk and test for each, ready to
          download. Averages are fine; you can refine them later.
        </p>
        {picker}
        {notice && <p role="status">{notice}</p>}
        {panel}
        <p className="text-muted">
          Or open{" "}
          {PRESETS.map((p, i) => (
            <span key={p.id}>
              {i > 0 && " or "}
              <button type="button" className="link" onClick={() => ws.setDrafts(p.lines, null)}>
                {p.id === "example" ? "a sample workload" : "one that’s already lean"}
              </button>
            </span>
          ))}
          .
        </p>
      </div>
    );
  }

  const update = (i: number, patch: Partial<DraftLine>) =>
    ws.setDrafts(
      drafts.map((d, j) => {
        if (i !== j) return d;
        const inferred = { ...d.inferred };
        for (const k of Object.keys(patch)) delete inferred[k as keyof typeof inferred];
        return { ...d, ...patch, inferred };
      }),
    );
  const incomplete = ws.errors.filter((e) => Object.keys(e).length > 0).length;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex flex-col gap-5">
        {picker}
        {notice && (
          <p role="status" className="rounded-control bg-gold-soft px-4 py-3">
            {notice}
          </p>
        )}
        {panel}
        <Card className="flex flex-col gap-8 p-5 sm:p-6">
          {drafts.map((d, i) => (
            <LineCard
              key={d.id}
              line={d}
              index={i}
              errors={tried || ws.importNote ? ws.errors[i] : undefined}
              canRemove={drafts.length > 1}
              onChange={(patch) => {
                setTried(true);
                update(i, patch);
              }}
              onRemove={() => ws.setDrafts(drafts.filter((_, j) => j !== i))}
              onDuplicate={() => {
                if (drafts.length >= MAX_LINES) return;
                ws.setDrafts([
                  ...drafts.slice(0, i + 1),
                  { ...d, id: newLineId(), label: `${d.label} copy`.trim().slice(0, 60) },
                  ...drafts.slice(i + 1),
                ]);
              }}
            />
          ))}
          <div className="flex flex-wrap justify-between gap-3 border-t border-line pt-5">
            <Button
              type="button"
              variant="secondary"
              disabled={drafts.length >= MAX_LINES}
              onClick={() =>
                ws.setDrafts([
                  ...drafts,
                  defaultLine({ id: newLineId(), label: `Workload ${drafts.length + 1}` }),
                ])
              }
            >
              <Plus size={18} aria-hidden /> Add a workload
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                if (window.confirm("Clear this workload and plan from your browser?")) {
                  setWay(null);
                  setNotice(null);
                  ws.reset();
                }
              }}
            >
              Clear my data
            </Button>
          </div>
        </Card>
      </div>
      <Baseline
        baseline={ws.baseline}
        incomplete={incomplete}
        importNote={ws.importNote}
        onNext={() => ws.setTab("plan")}
      />
    </div>
  );
}
