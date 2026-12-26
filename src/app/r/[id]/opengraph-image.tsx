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
      detail: "Free LLM cost optimizer, no login.",
    });
  }
  const { totals } = report.result;
  const labels = report.lines.map((l) => l.label);
  const lines =
    labels.length <= 2
      ? labels.join(" + ")
      : `${labels.slice(0, 2).join(" + ")} + ${labels.length - 2} more`;
  const best = totals.buckets.lowRisk;
  return renderOgCard(
    best.savingsMicros > 0
      ? {
          kicker: "This LLM bill could drop by",
          headline: `${formatUsd(best.savingsMicros, { cents: false })}/mo`,
          detail: `${lines}, ${formatUsd(totals.currentMicros, { cents: false })}/mo today. Quality not tested`,
        }
      : {
          kicker: "With the same providers, there is",
          headline: "Little to cut",
          detail: `${lines}, ${formatUsd(totals.currentMicros, { cents: false })}/mo today`,
        },
  );
}
