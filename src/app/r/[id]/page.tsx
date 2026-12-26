import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { PublicReportView } from "@/components/results/PublicReportView";
import { formatUsd } from "@/engine/money";
import { BRAND, siteUrl } from "@/lib/brand";
import { loadPublicReport } from "@/server/load-report";

export async function generateMetadata({ params }: PageProps<"/r/[id]">): Promise<Metadata> {
  const { id } = await params;
  const report = await loadPublicReport(id);
  if (!report) return { title: `Report not found · ${BRAND.name}` };
  const { totals } = report.result;
  const title =
    totals.buckets.lowRisk.savingsMicros > 0
      ? `This LLM bill could drop by ${formatUsd(totals.buckets.lowRisk.savingsMicros, { cents: false })}/mo`
      : "An LLM bill with little to cut";
  const description = `${report.lines.map((l) => l.label).join(" + ")}: ${formatUsd(totals.currentMicros, { cents: false })}/mo today, ${formatUsd(totals.buckets.safe.monthlyMicros, { cents: false })}/mo with no model change, ${formatUsd(totals.buckets.lowRisk.monthlyMicros, { cents: false })}/mo with the same providers. Run your own numbers on ${BRAND.name}.`;
  return {
    title: `${title} · ${BRAND.name}`,
    description,
    openGraph: { title, description, type: "article" },
    twitter: { card: "summary_large_image", title, description },
    // Reports are shared by link, not meant to be found by search.
    robots: { index: false, follow: true },
  };
}

export default function ReportPage({ params }: PageProps<"/r/[id]">) {
  return (
    <>
      <Header />
      <main className="page py-10 sm:py-14">
        <Suspense fallback={<ReportSkeleton />}>
          <Report params={params} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}

async function Report({ params }: { params: PageProps<"/r/[id]">["params"] }) {
  const { id } = await params;
  const report = await loadPublicReport(id);
  if (!report) notFound();
  return <PublicReportView report={report} url={`${siteUrl()}/r/${report.id}`} />;
}

function ReportSkeleton() {
  return (
    <div aria-hidden className="flex animate-pulse flex-col gap-6">
      <div className="h-16 rounded-control bg-line/60" />
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-28 rounded-control bg-line/60" />
        ))}
      </div>
      <div className="h-72 rounded-control bg-line/60" />
    </div>
  );
}
