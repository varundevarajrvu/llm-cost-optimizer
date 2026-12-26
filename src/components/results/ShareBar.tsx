"use client";

import { Check, ExternalLink, Link2, Mail, Share2 } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import type { BrandIconName } from "@/content/brand-icons";
import { type ShareTarget, shareLink, shareText } from "@/lib/share-links";
import { BrandIcon } from "../BrandIcon";

interface ShareBarProps {
  /** The public link, when it already exists (on the report page, or once created). */
  url: string | null;
  /**
   * Creates the public link on first use. Without it, and with no `url`, only `status` shows.
   * Nothing is stored until someone presses one of these buttons.
   */
  getUrl?: () => Promise<string | null>;
  /** The saving the public report itself shows. */
  monthlySavingsMicros: number;
  /** Shown when sharing is unavailable, or under the buttons when creating the link failed. */
  status?: string;
  /** Off on the report page itself, where "open report page" would link to where you are. */
  showOpenLink?: boolean;
}

/** Grey at rest, the brand colour on hover and focus. Email opens whatever mail app you use. */
const APPS: { id: ShareTarget; label: string; icon?: BrandIconName; hover: string }[] = [
  { id: "email", label: "Share by email", hover: "var(--accent)" },
  { id: "whatsapp", label: "Share on WhatsApp", icon: "whatsapp", hover: "#25D366" },
  { id: "linkedin", label: "Share on LinkedIn", icon: "linkedin", hover: "#0A66C2" },
  { id: "x", label: "Share on X", icon: "x", hover: "#000000" },
];

const round =
  "round dock-button inline-flex size-12 items-center justify-center rounded-full border border-line bg-surface text-muted";

const never = () => () => {};

export function ShareBar({
  url,
  getUrl,
  monthlySavingsMicros,
  status,
  showOpenLink = true,
}: ShareBarProps) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const canShare = useSyncExternalStore(
    never,
    () => typeof navigator.share === "function",
    () => false,
  );

  if (!url && !getUrl) return <p className="text-sm text-muted">{status}</p>;

  const text = shareText(monthlySavingsMicros);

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
  async function openTab(address: (u: string) => string) {
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    const u = await resolve();
    if (!u) {
      tab?.close();
      return;
    }
    if (tab) tab.location.assign(address(u));
    else window.location.assign(address(u));
  }

  async function mail() {
    const u = await resolve();
    if (u) window.location.assign(shareLink("email", u, text));
  }

  async function native() {
    const u = await resolve();
    if (!u) return;
    // Rejects when the person closes the sheet, or when making the link took longer than the
    // browser allows after a click. The other buttons still work, so there is nothing to say.
    await navigator.share({ text, url: u }).catch(() => {});
  }

  return (
    <div className="flex flex-col gap-2">
      <div
        role="group"
        aria-label="Share this report"
        aria-busy={busy}
        className="flex flex-wrap items-center gap-2.5"
      >
        <button type="button" onClick={copy} title="Copy link" className={round}>
          {copied ? <Check size={20} aria-hidden /> : <Link2 size={20} aria-hidden />}
          <span className="sr-only">Copy link</span>
        </button>
        {APPS.map((a) => {
          const style = { "--brand": a.hover } as React.CSSProperties;
          const inside = (
            <>
              {a.icon ? <BrandIcon name={a.icon} /> : <Mail size={20} aria-hidden />}
              <span className="sr-only">
                {a.label}
                {a.id !== "email" && " (opens in a new tab)"}
              </span>
            </>
          );
          return url ? (
            <a
              key={a.id}
              href={shareLink(a.id, url, text)}
              {...(a.id !== "email" && { target: "_blank", rel: "noopener noreferrer" })}
              title={a.label}
              style={style}
              className={round}
            >
              {inside}
            </a>
          ) : (
            <button
              key={a.id}
              type="button"
              onClick={() => (a.id === "email" ? mail() : openTab((u) => shareLink(a.id, u, text)))}
              title={a.label}
              style={style}
              className={round}
            >
              {inside}
            </button>
          );
        })}
        {canShare && (
          <button type="button" onClick={native} title="More ways to share" className={round}>
            <Share2 size={20} aria-hidden />
            <span className="sr-only">More ways to share</span>
          </button>
        )}
        {showOpenLink && (
          <button
            type="button"
            onClick={() => openTab((u) => u)}
            className="link inline-flex min-h-12 items-center gap-2 px-2"
          >
            <ExternalLink size={16} aria-hidden /> Open report page
            <span className="sr-only">(opens in a new tab)</span>
          </button>
        )}
      </div>
      <p role="status" className="text-sm text-muted">
        {copied ? "Link copied." : status}
      </p>
    </div>
  );
}
