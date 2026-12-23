import { formatUsd } from "@/engine/money";
import { loadPublicReport } from "@/server/load-report";
import { OG_SIZE, renderOgCard } from "@/server/og";

export const alt = "LLM cost report: potential monthly savings";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const report = await loadPublicReport(id);
  if (!report) {
    return renderOgCard({
      kicker: "Report not found",
      headline: "Run your numbers",
      detail: "See what your LLM bill should actually be.",
    });
  }
  const { totals } = report.result;
  const labels = report.lines.map((l) => l.label);
  const lines =
    labels.length <= 2
      ? labels.join(" + ")
      : `${labels.slice(0, 2).join(" + ")} + ${labels.length - 2} more`;
  return renderOgCard(
    totals.monthlySavingsMicros > 0
      ? {
          kicker: "This LLM bill could drop by",
          headline: `${formatUsd(totals.monthlySavingsMicros, { cents: false })}/mo`,
          detail: `${lines} · ${formatUsd(totals.currentMicros, { cents: false })}/mo today · ${formatUsd(totals.buckets.safe.monthlyMicros, { cents: false })}/mo with no model change`,
        }
      : {
          kicker: "This LLM setup is",
          headline: "Already efficient",
          detail: `${lines} · ${formatUsd(totals.currentMicros, { cents: false })}/mo`,
        },
  );
}
