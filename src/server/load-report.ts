import { DEMO_REPORT_ID, demoReport } from "./demo-report";
import { REPORT_ID_PATTERN, toPublicReport, type PublicReport } from "./reports";
import { getStore } from "./store";

/** Load the public (PII-free) view of a report, or null if the id is malformed or unknown. */
export async function loadPublicReport(id: string): Promise<PublicReport | null> {
  // The example report is computed, not stored, so it works with or without a database.
  if (id === DEMO_REPORT_ID) return demoReport();
  if (!REPORT_ID_PATTERN.test(id)) return null;
  const store = getStore();
  if (!store) return null;
  const report = await store.getReport(id);
  return report ? toPublicReport(report) : null;
}
