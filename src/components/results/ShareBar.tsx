"use client";

import { Check, ExternalLink, Link2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { formatUsd } from "@/engine/money";
import { Button } from "../ui";

interface ShareBarProps {
  /** The public link, when it already exists (on the report page, or once created). */
  url: string | null;
  /**
   * Creates the public link on first use. Without it, and with no `url`, only `status` shows.
   * Nothing is stored until someone presses one of these buttons.
   */
  getUrl?: () => Promise<string | null>;
  monthlySavingsMicros: number;
  /** Shown when sharing is unavailable, or under the buttons when creating the link failed. */
  status?: string;
  /** Off on the report page itself, where "open report page" would link to where you are. */
  showOpenLink?: boolean;
}

function shareText(monthly: number): string {
  return monthly > 0
    ? `Our LLM bill could drop by ${formatUsd(monthly, { cents: false })}/mo. Here’s the breakdown by model, caching and batch:`
    : "Checked our LLM spend against every major provider’s current prices:";
}

const btn =
  "inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-line bg-surface px-5 text-base font-medium text-ink hover:bg-bg";

export function ShareBar({
  url,
  getUrl,
  monthlySavingsMicros,
  status,
  showOpenLink = true,
}: ShareBarProps) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!url && !getUrl) return <p className="text-sm text-muted">{status}</p>;

  const text = shareText(monthlySavingsMicros);
  const targets = {
    open: (u: string) => u,
    x: (u: string) =>
      `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(u)}`,
    linkedin: (u: string) =>
      `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(u)}`,
  };

  async function resolve(): Promise<string | null> {
    if (url) return url;
    setBusy(true);
    try {
      return (await getUrl?.()) ?? null;
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      if (!url && typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        // The clipboard write starts inside the click (Safari requires that) and waits for the
        // link to be created.
        const blob = resolve().then((u) => {
          if (!u) throw new Error("no link");
          return new Blob([u], { type: "text/plain" });
        });
        await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
      } else {
        const u = await resolve();
        if (!u) return;
        await navigator.clipboard.writeText(u);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const u = url ?? (await resolve());
      if (u) window.prompt("Copy this link", u);
    }
  }

  /** Opens the tab inside the click (so pop-up blockers allow it), then points it at the link. */
  async function openTab(target: keyof typeof targets) {
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    const u = await resolve();
    if (!u) {
      tab?.close();
      return;
    }
    if (tab) tab.location.assign(targets[target](u));
    else window.location.assign(targets[target](u));
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2" aria-busy={busy}>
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
        {url ? (
          <>
            {showOpenLink && (
              <a href={url} target="_blank" rel="noopener" className={btn}>
                <ExternalLink size={16} aria-hidden /> Open report page
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            )}
            <a href={targets.x(url)} target="_blank" rel="noopener noreferrer" className={btn}>
              Share on X
            </a>
            <a
              href={targets.linkedin(url)}
              target="_blank"
              rel="noopener noreferrer"
              className={btn}
            >
              Share on LinkedIn
            </a>
          </>
        ) : (
          <>
            {showOpenLink && (
              <button type="button" onClick={() => openTab("open")} className={btn}>
                <ExternalLink size={16} aria-hidden /> Open report page
                <span className="sr-only">(opens in a new tab)</span>
              </button>
            )}
            <button type="button" onClick={() => openTab("x")} className={btn}>
              Share on X
            </button>
            <button type="button" onClick={() => openTab("linkedin")} className={btn}>
              Share on LinkedIn
            </button>
          </>
        )}
      </div>
      {status && (url || getUrl) && (
        <p role="status" className="text-sm text-muted">
          {status}
        </p>
      )}
    </div>
  );
}
