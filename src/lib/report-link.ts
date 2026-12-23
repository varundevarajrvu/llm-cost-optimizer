import type { WorkloadLine } from "@/engine/types";

/**
 * Public report links are created on demand, not on Calculate. The FAQ promises the form stays
 * in the browser "until you ask for a share link or email", so a report is stored only when
 * someone copies, opens or shares the link, or saves it by email. One report per set of lines:
 * asking again with the same lines reuses it.
 */

export interface ReportRef {
  id: string;
  url: string;
}

export type CreateReport = (
  lines: WorkloadLine[],
) => Promise<{ ok: true; id: string; url: string } | { ok: false; message: string }>;

export type EnsureResult = { ok: true; ref: ReportRef } | { ok: false; message: string };

/** What the public page will show: line names replaced by "Line 1", "Line 2"… unless shown. */
export function publicLines(lines: WorkloadLine[], hideNames: boolean): WorkloadLine[] {
  return hideNames ? lines.map((l, i) => ({ ...l, label: `Line ${i + 1}` })) : lines;
}

/** Identifies one shareable version of the lines (names hidden or not). */
export function reportKey(lines: WorkloadLine[], hideNames: boolean): string {
  return JSON.stringify({ hideNames, lines });
}

export class ReportLinker {
  private cached: { key: string; ref: ReportRef } | null = null;
  private inflight: { key: string; promise: Promise<EnsureResult> } | null = null;

  constructor(private readonly create: CreateReport) {}

  /** A report already made for these lines, e.g. restored after a reload. */
  seed(key: string, ref: ReportRef) {
    this.cached = { key, ref };
  }

  peek(key: string): ReportRef | null {
    return this.cached?.key === key ? this.cached.ref : null;
  }

  /** The link for these lines, creating the report only if there isn't one yet. */
  ensure(lines: WorkloadLine[], hideNames: boolean): Promise<EnsureResult> {
    const key = reportKey(lines, hideNames);
    const known = this.peek(key);
    if (known) return Promise.resolve({ ok: true, ref: known });
    // A double click shares the request already on its way.
    if (this.inflight?.key === key) return this.inflight.promise;

    const promise = this.create(publicLines(lines, hideNames)).then((res): EnsureResult => {
      if (this.inflight?.key === key) this.inflight = null;
      if (!res.ok) return { ok: false, message: res.message };
      const ref = { id: res.id, url: res.url };
      this.cached = { key, ref };
      return { ok: true, ref };
    });
    this.inflight = { key, promise };
    return promise;
  }
}
