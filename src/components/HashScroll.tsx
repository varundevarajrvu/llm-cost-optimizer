"use client";

import { useEffect } from "react";

/**
 * Keeps in-page anchors (/#calculate, /#faq) on target. Content above them (lazy videos, the
 * story section, fonts) can change height after the browser's first jump, which left the page
 * short of the calculator after a click and well past it after a reload. So we re-aim once the
 * layout has settled, and stop as soon as the user scrolls themselves.
 */
export function HashScroll() {
  useEffect(() => {
    // The browser's own restoration replays an offset from the old layout; start from the URL.
    history.scrollRestoration = "manual";

    let timers: ReturnType<typeof setTimeout>[] = [];
    const cancel = () => {
      timers.forEach(clearTimeout);
      timers = [];
    };
    const settle = () => {
      const id = decodeURIComponent(location.hash.slice(1));
      const el = id ? document.getElementById(id) : null;
      if (!el) return;
      // Where the browser itself puts an anchor: the page's scroll padding plus the target's margin.
      const offset =
        (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) +
        (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
      if (Math.abs(el.getBoundingClientRect().top - offset) > 8)
        el.scrollIntoView({ block: "start" });
    };
    const schedule = () => {
      cancel();
      timers = [150, 600, 1200].map((ms) => setTimeout(settle, ms));
    };

    schedule();
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href*='#']");
      if (a instanceof HTMLAnchorElement && a.pathname === location.pathname) schedule();
    };
    document.addEventListener("click", onClick);
    // A user scrolling on their own wins over any pending correction.
    const userScroll = ["wheel", "touchstart", "keydown"] as const;
    userScroll.forEach((t) => window.addEventListener(t, cancel, { passive: true }));
    return () => {
      cancel();
      document.removeEventListener("click", onClick);
      userScroll.forEach((t) => window.removeEventListener(t, cancel));
    };
  }, []);

  return null;
}
