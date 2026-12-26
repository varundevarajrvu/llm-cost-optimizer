"use client";

import { Download, Link2, Printer } from "lucide-react";
import { useState } from "react";
import { PRICING_VERSION } from "@/data/pricing";
import { analyzeWorkload } from "@/engine/analyze";
import type { Plan, PlanSettings } from "@/engine/plan";
import type { WorkloadLine } from "@/engine/types";
import { litellmConfig } from "@/lib/actions";
import { reportLinker } from "@/lib/api-client";
import { planCsv, planJson } from "@/lib/export-plan";
import { ShareBar } from "../results/ShareBar";
import { Button, Card } from "../ui";

function save(name: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ExportBar({
  plan,
  settings,
  lines,
  sharingEnabled,
}: {
  plan: Plan;
  settings: PlanSettings;
  lines: WorkloadLine[];
  sharingEnabled: boolean;
}) {
  const [sharing, setSharing] = useState(false);
  const [hideNames, setHideNames] = useState(true);
  const [status, setStatus] = useState<string>();
  return (
    <Card className="no-print p-5 sm:p-6">
      <h2 className="font-display text-2xl">Take the plan with you</h2>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button type="button" onClick={() => window.print()}>
          <Printer size={18} aria-hidden /> Print or save as PDF
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => save("tokenfloor-plan.csv", "text/csv", planCsv(plan))}
        >
          <Download size={18} aria-hidden /> CSV
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() =>
            save(
              "tokenfloor-plan.json",
              "application/json",
              planJson(plan, settings, PRICING_VERSION),
            )
          }
        >
          <Download size={18} aria-hidden /> JSON
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => save("litellm.yaml", "text/yaml", litellmConfig(plan.lines))}
        >
          <Download size={18} aria-hidden /> LiteLLM config
        </Button>
        {sharingEnabled && (
          <Button
            type="button"
            variant="ghost"
            aria-expanded={sharing}
            onClick={() => setSharing((s) => !s)}
          >
            <Link2 size={18} aria-hidden /> Share a link
          </Button>
        )}
      </div>
      <p className="mt-3 text-sm text-muted">
        These files are made in your browser. The LiteLLM config reads keys from your environment
        and contains none.
      </p>
      {sharing && (
        <div className="mt-5 flex flex-col gap-3 border-t border-line pt-5">
          <p>
            A link stores this workload on our server, and anyone with the link can open it. It
            shows the standard scenarios, not your switches or test results.
          </p>
          <label className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              checked={hideNames}
              onChange={(e) => setHideNames(e.target.checked)}
              className="size-5 accent-[var(--accent)]"
            />
            Hide workload names
          </label>
          <ShareBar
            url={null}
            getUrl={async () => {
              setStatus(undefined);
              const r = await reportLinker.ensure(lines, hideNames);
              if (!r.ok) {
                setStatus(r.message);
                return null;
              }
              return r.ref.url;
            }}
            // The link shows the standard scenarios, so the message quotes theirs, not your switches.
            monthlySavingsMicros={analyzeWorkload(lines).totals.buckets.lowRisk.savingsMicros}
            status={status}
          />
        </div>
      )}
    </Card>
  );
}
