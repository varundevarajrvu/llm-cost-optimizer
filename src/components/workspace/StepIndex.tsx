"use client";

import { useEffect, useState } from "react";
import { STEPS, stepId } from "./Waterfall";

/** Beside the numbered waterfall on wide screens: which step you are reading, and a way to jump. */
export function StepIndex() {
  const [current, setCurrent] = useState<string>(STEPS[0].key);

  useEffect(() => {
    // The step crossing a thin band at the middle of the page below the header is the one in view.
    const seen = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((e) => e.isIntersecting);
        if (hit) setCurrent((hit.target as HTMLElement).dataset.step!);
      },
      { rootMargin: "-53% 0px -46% 0px" },
    );
    for (const s of STEPS) {
      const row = document.getElementById(stepId(s.key));
      if (row) seen.observe(row);
    }
    return () => seen.disconnect();
  }, []);

  return (
    <nav aria-label="Steps" className="no-print sticky top-24 hidden self-start lg:block">
      <ol className="border-l border-line text-sm">
        {STEPS.map((s) => (
          <li key={s.key}>
            <button
              type="button"
              aria-current={current === s.key ? "step" : undefined}
              onClick={() => {
                document.getElementById(stepId(s.key))?.scrollIntoView({ block: "center" });
                setCurrent(s.key);
              }}
              className="-ml-px flex min-h-9 w-full items-center gap-2 border-l-2 border-transparent pl-4 text-left text-muted hover:text-ink aria-[current=step]:border-accent aria-[current=step]:font-medium aria-[current=step]:text-ink"
            >
              {s.number && <span className="num w-3">{s.number}</span>}
              {s.name}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
