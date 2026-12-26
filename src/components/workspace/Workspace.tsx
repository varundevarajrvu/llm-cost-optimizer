"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { PlanStep } from "./PlanStep";
import { TABS, useWorkspace } from "./state";

const loading = () => <p className="py-12 text-muted">Loading…</p>;
// Its form, importers and AI input are a third of the workspace, and the plan needs none of them.
const WorkloadStep = dynamic(() => import("./WorkloadStep").then((m) => m.WorkloadStep), {
  loading,
});
const CompressionLab = dynamic(
  () => import("../labs/CompressionLab").then((m) => m.CompressionLab),
  { loading },
);
const CacheLab = dynamic(() => import("../labs/CacheLab").then((m) => m.CacheLab), { loading });
const GpuLab = dynamic(() => import("../labs/GpuLab").then((m) => m.GpuLab), { loading });

export function Workspace({
  aiEnabled,
  sharingEnabled,
}: {
  aiEnabled: boolean;
  sharingEnabled: boolean;
}) {
  const ws = useWorkspace();
  // Tabs fade in when you change them, not on the first one, which would only delay the page.
  const [shown, setShown] = useState(ws.tab);
  const [moved, setMoved] = useState(false);
  if (shown !== ws.tab) {
    setShown(ws.tab);
    setMoved(true);
  }
  return (
    <>
      <nav
        aria-label="Workspace"
        className="no-print -mx-4 mb-8 relative overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0"
      >
        <ul className="flex gap-6">
          {TABS.map((t) => (
            <li key={t.id}>
              <a
                href={`#${t.id}`}
                aria-current={ws.tab === t.id ? "step" : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  ws.setTab(t.id);
                }}
                className="flex min-h-12 items-center whitespace-nowrap border-b-2 border-transparent text-[15px] font-medium text-muted hover:text-ink aria-[current=step]:border-accent aria-[current=step]:text-ink"
              >
                {t.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {ws.returnToOwn && (
        <p className="no-print mb-6 rounded-control bg-accent-soft px-4 py-3">
          This is the sample. Your own workload is still saved.{" "}
          <button type="button" className="link" onClick={ws.returnToOwn}>
            Go back to it
          </button>
        </p>
      )}
      <div key={ws.tab} className={moved ? "fade-in" : undefined}>
        {ws.tab === "workload" && <WorkloadStep ws={ws} aiEnabled={aiEnabled} />}
        {ws.tab === "plan" && <PlanStep ws={ws} sharingEnabled={sharingEnabled} />}
        {ws.tab === "compress" && <CompressionLab ws={ws} />}
        {ws.tab === "cache" && <CacheLab ws={ws} />}
        {ws.tab === "gpu" && <GpuLab ws={ws} />}
      </div>
    </>
  );
}
