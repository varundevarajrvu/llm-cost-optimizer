"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { MODELS } from "@/data/pricing";
import { formatUsd } from "@/engine/money";
import { BRAND } from "@/lib/brand";
import type { PublicReport } from "@/server/reports";
import { TASK_LABEL } from "../calculator/labels";
import { Card } from "../ui";
import { ResultsView } from "./ResultsView";
import { ShareBar } from "./ShareBar";

const nameOf = (id: string) => MODELS.find((m) => m.modelId === id)?.displayName ?? id;
const int = (n: number) => n.toLocaleString("en-US");

/** The public, shareable report: no email or company, plus the "run your own" growth loop. */
export function PublicReportView({ report, url }: { report: PublicReport; url: string }) {
  const { totals } = report.result;
  const created = new Date(report.createdAt).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

  return (
    <div className="flex flex-col gap-8">
      <Link href="/" className="text-[15px] font-semibold tracking-tight text-ink">
        {BRAND.name}
      </Link>

      <div className="flex flex-col gap-4 rounded-[8px] bg-ink p-6 text-white sm:flex-row sm:items-center sm:justify-between">
        <p className="text-lg">
          {totals.monthlySavingsMicros > 0 ? (
            <>
              Someone&apos;s LLM bill could drop by{" "}
              <span className="num font-semibold">
                {formatUsd(totals.monthlySavingsMicros, { cents: false })}/mo
              </span>
              .
            </>
          ) : (
            "This team's LLM setup is already efficient."
          )}
        </p>
        <Link
          href="/#calculate"
          className="inline-flex shrink-0 items-center gap-2 rounded-[6px] bg-white px-4 py-2.5 text-sm font-semibold text-ink hover:bg-accent-soft"
        >
          Run your own numbers <ArrowRight size={16} aria-hidden />
        </Link>
      </div>

      <div>
        <h1 className="font-serif text-4xl text-ink">LLM cost report</h1>
        <p className="mt-1 text-sm text-muted">
          Created {created} · prices as of {report.pricingVersion} (this report keeps them even if
          prices change)
        </p>
      </div>

      <Card className="overflow-x-auto p-5 sm:p-6">
        <table className="num w-full min-w-[560px] text-sm">
          <caption className="mb-3 text-left text-sm font-semibold text-ink">The workload</caption>
          <thead>
            <tr className="border-b border-line text-left text-xs text-muted">
              <th scope="col" className="py-2 font-medium">
                Line
              </th>
              <th scope="col" className="py-2 font-medium">
                Model today
              </th>
              <th scope="col" className="py-2 font-medium">
                Task
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Requests / mo
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Tokens in / out
              </th>
            </tr>
          </thead>
          <tbody>
            {report.lines.map((l) => (
              <tr key={l.id} className="border-b border-line/70">
                <th scope="row" className="py-2 text-left font-sans font-medium">
                  {l.label}
                </th>
                <td className="py-2 font-sans">{nameOf(l.modelId)}</td>
                <td className="py-2 font-sans text-muted">{TASK_LABEL[l.taskType]}</td>
                <td className="py-2 text-right">{int(l.requestsPerMonth)}</td>
                <td className="py-2 text-right">
                  {int(l.avgInputTokens)} / {int(l.avgOutputTokens)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <ResultsView
        result={report.result}
        efficientSlot={
          <Link href="/#calculate" className="text-sm font-semibold text-accent underline">
            Check your own stack
          </Link>
        }
        meterlineSlot={
          <Link
            href="/#calculate"
            className="inline-flex rounded-[6px] bg-white px-4 py-2.5 text-sm font-semibold text-ink hover:bg-accent-soft"
          >
            Run your own numbers
          </Link>
        }
      />

      <Card className="flex flex-col gap-4 p-5 sm:p-6">
        <h2 className="text-sm font-semibold text-ink">Share this report</h2>
        <ShareBar url={url} monthlySavingsMicros={totals.monthlySavingsMicros} />
      </Card>
    </div>
  );
}
