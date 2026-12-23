"use client";

import { useInView } from "motion/react";
import dynamic from "next/dynamic";
import { useRef } from "react";
import { Card } from "../ui";

/** Roughly the calculator's own height, so mounting it doesn't push the page around. */
function CalculatorPlaceholder() {
  return (
    <Card aria-hidden className="min-h-[660px] animate-pulse bg-surface/60 sm:min-h-[1100px]" />
  );
}

// The calculator (form, engine, catalog, validation) is the heaviest thing on the page to
// hydrate, and it sits far below the fold. Loading it client-side only, as the visitor scrolls
// towards it, took it out of the work done at page load (see DEVLOG, 23 Dec: TBT 814 → … ms).
const Calculator = dynamic(() => import("./Calculator").then((m) => m.Calculator), {
  ssr: false,
  loading: CalculatorPlaceholder,
});

export function LazyCalculator(props: { aiEnabled: boolean; sharingEnabled: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  // Start well before it's on screen, so it's ready by the time anyone reaches it. A link to
  // #calculate lands the placeholder in view, which mounts it straight away.
  const near = useInView(ref, { margin: "1200px 0px", once: true });
  return <div ref={ref}>{near ? <Calculator {...props} /> : <CalculatorPlaceholder />}</div>;
}
