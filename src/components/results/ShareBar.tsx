"use client";

import { Check, ExternalLink, Link2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { formatUsd } from "@/engine/money";
import { Button } from "../ui";

interface ShareBarProps {
  url: string | null;
  monthlySavingsMicros: number;
  /** Shown instead of the buttons when the link isn't ready or sharing is unavailable. */
  status?: string;
  /** Off on the report page itself, where "open report page" would link to where you are. */
  showOpenLink?: boolean;
}

function shareText(monthly: number): string {
  return monthly > 0
    ? `Our LLM bill could drop by ${formatUsd(monthly, { cents: false })}/mo. Here’s the breakdown by model, caching and batch:`
    : "Checked our LLM spend against every major provider’s current prices:";
}

export function ShareBar({
  url,
  monthlySavingsMicros,
  status,
  showOpenLink = true,
}: ShareBarProps) {
  const [copied, setCopied] = useState(false);

  if (!url) {
    return <p className="text-sm text-muted">{status ?? "Preparing your share link…"}</p>;
  }

  const text = shareText(monthlySavingsMicros);
  const x = `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
  const linkedin = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url!);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link", url!);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" variant="secondary" onClick={copy} aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          {copied ? (
            <motion.span
              key="check"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="inline-flex items-center gap-2 text-accent"
            >
              <Check size={16} aria-hidden /> Copied!
            </motion.span>
          ) : (
            <motion.span
              key="link"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="inline-flex items-center gap-2"
            >
              <Link2 size={16} aria-hidden /> Copy link
            </motion.span>
          )}
        </AnimatePresence>
      </Button>
      {showOpenLink && (
        <a
          href={url}
          target="_blank"
          rel="noopener"
          className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-line bg-surface px-5 text-base font-medium text-ink hover:bg-bg"
        >
          <ExternalLink size={16} aria-hidden /> Open report page
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      )}
      <a
        href={x}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center rounded-[10px] border border-line bg-surface px-5 text-base font-medium text-ink hover:bg-bg"
      >
        Share on X
      </a>
      <a
        href={linkedin}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center rounded-[10px] border border-line bg-surface px-5 text-base font-medium text-ink hover:bg-bg"
      >
        Share on LinkedIn
      </a>
    </div>
  );
}
