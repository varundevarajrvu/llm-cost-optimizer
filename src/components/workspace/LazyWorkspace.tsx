"use client";

import dynamic from "next/dynamic";

/** Client-only: the first render reads the draft saved in this browser. */
export const LazyWorkspace = dynamic(() => import("./Workspace").then((m) => m.Workspace), {
  ssr: false,
  loading: () => (
    <div aria-hidden className="min-h-[70vh] animate-pulse">
      <div className="mb-8 h-12 border-b border-line" />
      <div className="mx-auto h-64 max-w-3xl rounded-panel bg-line/50" />
    </div>
  ),
});
