"use client";

import dynamic from "next/dynamic";

/** Client-only: costs use the workload saved in this browser. */
export const LazyModelsTable = dynamic(() => import("./ModelsTable").then((m) => m.ModelsTable), {
  ssr: false,
  loading: () => <div aria-hidden className="h-[80vh] animate-pulse rounded-panel bg-line/40" />,
});
