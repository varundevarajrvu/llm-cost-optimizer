"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { formatDate } from "@/lib/format";
import { priceAge } from "@/lib/price-age";

const noSubscribe = () => () => {};

/** Says plainly when a report's prices may no longer be current. Renders nothing otherwise. */
export function PriceAgeNote({ pricingVersion }: { pricingVersion: string }) {
  // null on the server and during hydration, today's date afterwards.
  const today = useSyncExternalStore(
    noSubscribe,
    () => new Date().toISOString().slice(0, 10),
    () => null,
  );
  const age = priceAge(pricingVersion, today ? new Date(`${today}T00:00:00Z`) : null);
  if (age.kind === "fresh") return null;

  return (
    <p
      role="note"
      className="rounded-[10px] border border-warn/40 bg-surface p-4 text-[15px] text-ink"
    >
      {age.kind === "superseded" ? (
        <>
          Prices have changed since this report: it used prices checked {formatDate(pricingVersion)}
          , and the calculator now has prices from {formatDate(age.current)}.{" "}
          <Link href="/#calculate" className="font-medium text-accent underline underline-offset-4">
            Run the numbers again
          </Link>{" "}
          for today’s figures.
        </>
      ) : (
        <>
          These prices were checked {age.days} days ago ({formatDate(pricingVersion)}). Providers
          change prices often, so check the{" "}
          <Link href="/sources" className="font-medium text-accent underline underline-offset-4">
            source pages
          </Link>{" "}
          before acting on them.
        </>
      )}
    </p>
  );
}
