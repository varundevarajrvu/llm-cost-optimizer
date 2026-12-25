"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { MODELS } from "@/data/pricing";
import { formatUsd } from "@/engine/money";
import { formatDate } from "@/lib/format";
import type { PublicReport } from "@/server/reports";
import { QUALITY_LABEL, TASK_LABEL } from "../calculator/labels";
import { Card } from "../ui";
import { ResultsView } from "./ResultsView";
import { ShareBar } from "./ShareBar";

const nameOf = (id: string) => MODELS.find((m) => m.modelId === id)?.displayName ?? id;
const int = (n: number) => n.toLocaleString("en-US");

/** The public, shareable report: no email or company, plus the "run your own" growth loop. */
export function PublicReportView({ report, url }: { report: PublicReport; url: string }) {
  const { totals } = report.result;
  const isExample = report.id === "demo";
  const created = new Date(report.createdAt).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

  return (
    <div className="flex flex-col gap-8">
      <div className="on-dark flex flex-col gap-4 rounded-[10px] p-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-lg">
          {totals.monthlySavingsMicros > 0 ? (
            <>
              {isExample
                ? "This example LLM bill could drop by"
                : "Someone’s LLM bill could drop by"}{" "}
              <span className="num font-semibold">
                {formatUsd(totals.monthlySavingsMicros, { cents: false })}/mo
              </span>
              .
            </>
          ) : (
            "This team’s LLM setup is already efficient."
          )}
        </p>
        <Link
          href="/"
          className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-[10px] bg-lime px-6 text-base font-semibold text-spruce hover:bg-[#d6f88f]"
        >
          Check your own LLM bill <ArrowRight size={16} aria-hidden />
        </Link>
      </div>

      <div>
        {isExample && (
          <p className="mb-3 inline-flex rounded-full border border-accent/40 bg-accent-soft px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-accent">
            Example report
          </p>
        )}
        <h1 className="font-display text-4xl leading-tight sm:text-5xl text-ink">
          LLM cost report
        </h1>
        <p className="mt-1 text-sm text-muted">
          {isExample
            ? `A sample workload (a support bot and nightly ticket tagging), calculated live with prices checked ${formatDate(report.pricingVersion)}.`
            : `Created ${created} · prices checked ${formatDate(report.pricingVersion)} (this report keeps them even if prices change)`}
        </p>
      </div>

      <Card className="p-5 sm:p-6">
        {/* Phones: one card per line. Wider screens: the table. */}
        <h2 className="mb-3 text-sm font-semibold text-ink sm:hidden">The workload</h2>
        <ul className="flex flex-col divide-y divide-line sm:hidden">
          {report.lines.map((l) => (
            <li key={l.id} className="py-3 first:pt-0 last:pb-0">
              <p className="font-medium text-ink">{l.label}</p>
              <dl className="num mt-1 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-sm">
                <dt className="text-muted">Model today</dt>
                <dd className="font-sans">{nameOf(l.modelId)}</dd>
                <dt className="text-muted">Task</dt>
                <dd className="font-sans">{TASK_LABEL[l.taskType]}</dd>
                <dt className="text-muted">Quality bar</dt>
                <dd className="font-sans">{QUALITY_LABEL[l.quality]}</dd>
                <dt className="text-muted">Requests / mo</dt>
                <dd>{int(l.requestsPerMonth)}</dd>
                <dt className="text-muted">Tokens in / out</dt>
                <dd>
                  {int(l.avgInputTokens)} / {int(l.avgOutputTokens)}
                </dd>
              </dl>
            </li>
          ))}
        </ul>
        <table className="num hidden w-full text-sm sm:table">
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
              <th scope="col" className="py-2 font-medium">
                Quality bar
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
                <td className="py-2 font-sans text-muted">{QUALITY_LABEL[l.quality]}</td>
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
        inputs={report.lines}
        showEditInputs={false}
        efficientSlot={
          <Link href="/#calculate" className="text-sm font-semibold text-accent underline">
            Check your own stack
          </Link>
        }
        meterlineSlot={
          <Link
            href="/#calculate"
            className="inline-flex min-h-11 items-center rounded-[10px] bg-accent px-5 font-semibold text-white hover:bg-accent-hover"
          >
            Run your own numbers
          </Link>
        }
      />

      <Card className="flex flex-col gap-4 p-5 sm:p-6">
        <h2 className="text-sm font-semibold text-ink">Share this report</h2>
        <ShareBar
          url={url}
          monthlySavingsMicros={totals.monthlySavingsMicros}
          showOpenLink={false}
        />
      </Card>
    </div>
  );
}
