"use client";

import { motion, useReducedMotion, useScroll, useSpring } from "motion/react";
import Link from "next/link";
import { Wordmark } from "../Wordmark";

/**
 * Slim dark header that stays put, so the Calculate button is always one click away, with a
 * reading-progress bar along its top edge. Links are absolute so it works on every page.
 */
export function Header() {
  const { scrollYProgress } = useScroll();
  const reduced = useReducedMotion();
  const progress = useSpring(scrollYProgress, { stiffness: 200, damping: 40 });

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
          <Link href="/sources" className="flex min-h-11 items-center px-3 hover:text-lime">
            Sources
          </Link>
          <Link href="/#faq" className="hidden min-h-11 items-center px-3 hover:text-lime md:flex">
            FAQ
          </Link>
          <Link
            href="/#calculate"
            className="ml-2 flex min-h-11 items-center rounded-[10px] bg-lime px-5 font-semibold text-spruce hover:bg-[#d6f88f]"
          >
            Calculate
          </Link>
        </div>
      </nav>
    </header>
  );
}
