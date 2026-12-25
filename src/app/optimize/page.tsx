import type { Metadata } from "next";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { LazyWorkspace } from "@/components/workspace/LazyWorkspace";
import { BRAND } from "@/lib/brand";
import { aiIntakeEnabled } from "@/server/intake-llm";
import { getStore } from "@/server/store";

export const metadata: Metadata = {
  title: `Optimize: build your savings plan · ${BRAND.name}`,
  description:
    "Enter or import your LLM usage, compare scenarios, and export a savings plan with the maths, risks and tests for every change.",
  alternates: { canonical: "/optimize" },
};

// AI intake and sharing are environment flags, fixed per deployment, so this can be prerendered.
export default function OptimizePage() {
  return (
    <>
      <Header active="/optimize" />
      <main className="page min-h-screen pt-3 pb-16">
        <h1 className="sr-only">Optimize your LLM costs</h1>
        <LazyWorkspace aiEnabled={aiIntakeEnabled()} sharingEnabled={getStore() !== null} />
        <noscript>
          <p className="py-10">
            The workspace runs in your browser, so it needs JavaScript. The prices and formulas are
            on the Models and Methodology pages.
          </p>
        </noscript>
      </main>
      <Footer />
    </>
  );
}
