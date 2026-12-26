"use client";

import { Upload } from "lucide-react";
import { useId, useState } from "react";
import {
  importUsage,
  linesFromImport,
  MAX_IMPORT_BYTES,
  type UsageImport,
} from "@/lib/import-usage";
import type { DraftLine } from "@/lib/workload-draft";
import { Button, Field, NumberInput } from "../ui";
import type { ImportNote } from "./state";

const SOURCE = { langfuse: "Langfuse", helicone: "Helicone", generic: "usage" };
const SAMPLES = [
  { file: "langfuse-sample.csv", label: "Langfuse CSV" },
  { file: "helicone-sample.jsonl", label: "Helicone JSONL" },
  { file: "generic-sample.csv", label: "plain CSV" },
];
const int = (n: number) => n.toLocaleString("en-US");

/** Read a usage export on this device, show what was found, then turn it into workloads. */
export function ImportPanel({
  onImport,
}: {
  onImport: (lines: DraftLine[], note: ImportNote) => void;
}) {
  const id = useId();
  const [data, setData] = useState<UsageImport | null>(null);
  const [days, setDays] = useState(NaN);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  function load(text: string) {
    const r = importUsage(text);
    setError(r.ok ? null : r.message);
    setData(r.ok ? r.data : null);
    if (r.ok) setDays(r.data.days ?? NaN);
  }
  async function readFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setData(null);
      setError("This file is over 25 MB. Export a shorter date range.");
      return;
    }
    load(await file.text());
  }
  async function readSample(file: string) {
    const res = await fetch(`/samples/${file}`);
    if (res.ok) load(await res.text());
    else setError("The sample didn’t load. Try again.");
  }

  if (data) {
    const shown = data.groups.slice(0, 20);
    const ok = Number.isFinite(days) && days > 0;
    return (
      <div className="flex flex-col gap-5">
        <div>
          <h3 className="font-display text-2xl">
            {int(data.used)} calls from your {SOURCE[data.source]} export
          </h3>
          <p className="mt-1 text-muted">
            {data.duplicates > 0 && `${int(data.duplicates)} duplicates removed. `}
            {data.skipped > 0 &&
              `${int(data.skipped)} rows left out because they aren’t model calls. `}
            Prompts and replies were not read.
          </p>
        </div>
        <div className="relative overflow-x-auto">
          <table className="num w-full min-w-[560px] text-[15px]">
            <caption className="sr-only">Calls grouped by name and model</caption>
            <thead className="border-b border-line text-left text-sm text-muted">
              <tr>
                {["Name", "Model in export", "Calls", "Avg in", "Avg out", "Cached"].map((h, i) => (
                  <th
                    key={h}
                    scope="col"
                    className={`py-2 font-medium ${i > 1 ? "text-right" : ""}`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((g) => (
                <tr key={`${g.name}-${g.model}`} className="border-b border-line/70">
                  <td className="py-2 pr-3">{g.name}</td>
                  <td className="py-2 pr-3">
                    {g.model}
                    {!g.modelId && (
                      <span className="block text-sm text-warn">You’ll pick this</span>
                    )}
                  </td>
                  <td className="py-2 text-right">{int(g.calls)}</td>
                  <td className="py-2 text-right">{int(g.avgInput)}</td>
                  <td className="py-2 text-right">{int(g.avgOutput)}</td>
                  <td className="py-2 text-right">
                    {g.cachedPct === undefined ? "Unknown" : `${Math.round(g.cachedPct)}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data.groups.length > 20 && (
          <p className="text-sm text-muted">
            We’ll use the 20 largest of {int(data.groups.length)} groups.
          </p>
        )}
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-52">
            <Field
              label="Days this covers"
              htmlFor={`${id}-days`}
              helper={data.days ? "Read from the timestamps." : "No dates in the file."}
            >
              <NumberInput id={`${id}-days`} value={days} onChange={setDays} />
            </Field>
          </div>
          <Button
            type="button"
            variant="gold"
            disabled={!ok}
            onClick={() =>
              onImport(linesFromImport(data, days), {
                source: data.source,
                days,
                used: data.used,
                duplicates: data.duplicates,
                skipped: data.skipped,
                billedMonthlyUsd:
                  data.billedUsd === undefined ? null : (data.billedUsd / days) * 30,
              })
            }
          >
            Use these workloads
          </Button>
          <Button type="button" variant="ghost" onClick={() => setData(null)}>
            Choose another file
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <label
        htmlFor={`${id}-file`}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void readFile(e.dataTransfer.files[0]);
        }}
        className={`flex cursor-pointer flex-col items-center gap-2 rounded-control border-2 border-dashed px-6 py-10 text-center focus-within:outline-2 focus-within:outline-[var(--focus)] ${over ? "border-accent bg-accent-soft" : "border-line hover:border-accent/50"}`}
      >
        <Upload aria-hidden className="text-accent" />
        <span className="font-medium">Drop a Langfuse, Helicone or CSV export here</span>
        <span className="text-sm text-muted">
          CSV, JSON or JSONL, up to 25 MB. It’s read on this device and never uploaded.
        </span>
        <input
          id={`${id}-file`}
          type="file"
          accept=".csv,.json,.jsonl,.ndjson,.txt"
          className="sr-only"
          onChange={(e) => {
            void readFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <p className="text-sm text-muted">
        No export to hand? Try a made-up week of traffic:{" "}
        {SAMPLES.map((s, i) => (
          <span key={s.file}>
            {i > 0 && ", "}
            <button type="button" className="link" onClick={() => readSample(s.file)}>
              {s.label}
            </button>
          </span>
        ))}
        .
      </p>
    </div>
  );
}
