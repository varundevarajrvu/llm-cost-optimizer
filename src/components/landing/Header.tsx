"use client";

import { motion, useReducedMotion, useScroll, useSpring } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Wordmark } from "../Wordmark";

/**
 * Slim dark header that stays put, so the Calculate button is always one click away, with a
 * reading-progress bar along its top edge. Links are absolute so it works on every page.
 * On phones, the links move into a small menu so the bar fits the screen.
 */
export function Header() {
  const { scrollYProgress } = useScroll();
  const reduced = useReducedMotion();
  const progress = useSpring(scrollYProgress, { stiffness: 200, damping: 40 });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="on-dark sticky top-0 z-40 border-b border-spruce-line">
      <motion.div
        aria-hidden
        className="absolute inset-x-0 top-0 h-0.5 origin-left bg-lime"
        style={{ scaleX: reduced ? scrollYProgress : progress }}
      />
      <nav aria-label="Main" className="page flex h-16 items-center justify-between">
        <Link href="/" className="flex min-h-11 items-center">
          <Wordmark tone="dark" />
        </Link>
        <div className="flex items-center gap-1 text-[15px] text-[#e6efe9] sm:gap-2">
          <Link
            href="/#how-it-works"
            className="hidden min-h-11 items-center px-3 hover:text-lime md:flex"
          >
            How it works
          </Link>
          <Link
            href="/sources"
            className="hidden min-h-11 items-center px-3 hover:text-lime sm:flex"
          >
            Sources
          </Link>
          <Link href="/#faq" className="hidden min-h-11 items-center px-3 hover:text-lime md:flex">
            FAQ
          </Link>
          <Link href="/guide" className="hidden min-h-11 items-center px-3 hover:text-lime md:flex">
            Guide
          </Link>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((o) => !o)}
            className="flex min-h-11 items-center px-3 hover:text-lime md:hidden"
          >
            {open ? "Close" : "Menu"}
          </button>
          <Link
            href="/#calculate"
            className="ml-2 flex min-h-11 items-center rounded-[10px] bg-lime px-4 font-semibold text-spruce hover:bg-[#d6f88f] sm:px-5"
          >
            Calculate
          </Link>
        </div>
      </nav>
      {open && (
        <div id="mobile-menu" className="border-t border-spruce-line md:hidden">
          <ul className="page flex flex-col py-2 text-[15px] text-[#e6efe9]">
            {[
              ["/guide", "New here? Guide"],
              ["/#how-it-works", "How it works"],
              ["/sources", "Sources", "sm:hidden"],
              ["/#faq", "FAQ"],
            ].map(([href, label, visibility]) => (
              <li key={href} className={visibility}>
                <Link
                  href={href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-11 items-center hover:text-lime"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </header>
  );
}
