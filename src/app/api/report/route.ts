import { WorkloadSchema } from "@/engine/schema";
import { siteUrl } from "@/lib/brand";
import { clientIp, LIMITS, withinLimits } from "@/server/guards";
import { buildReport } from "@/server/reports";
import { getRateLimitStore, getStore } from "@/server/store";

/** Save a report and return its public URL. The server recomputes every number. */
export async function POST(request: Request) {
  const store = getStore();
  if (!store) {
    return Response.json(
      { ok: false, message: "Sharing isn’t available right now." },
      { status: 503 },
    );
  }
  if (
    !(await withinLimits(getRateLimitStore(), clientIp(request.headers), [LIMITS.reportPerHour]))
  ) {
    return Response.json(
      { ok: false, message: "Too many reports. Try again later." },
      { status: 429 },
    );
  }

  const parsed = WorkloadSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ ok: false, message: "Invalid workload." }, { status: 400 });
  }

  const report = buildReport(parsed.data.lines);
  await store.saveReport(report);
  return Response.json({ ok: true, id: report.id, url: `${siteUrl()}/r/${report.id}` });
}
