"use client";

import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring } from "motion/react";
import { useState } from "react";
import { BRAND } from "@/lib/brand";

/** Slim header that hides on scroll down and returns on scroll up, plus a reading-progress bar. */
export function Header() {
  const { scrollY, scrollYProgress } = useScroll();
  const reduced = useReducedMotion();
  const progress = useSpring(scrollYProgress, { stiffness: 200, damping: 40 });
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    setScrolled(y > 8);
    if (reduced) return;
    if (y > 80 && y - prev > 8) setHidden(true);
    else if (y < prev) setHidden(false);
  });

  return (
    <motion.header
      animate={{ y: hidden ? "-100%" : "0%" }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={`fixed inset-x-0 top-0 z-40 h-14 transition-colors ${
        scrolled ? "border-b border-line bg-surface/95 backdrop-blur" : "bg-transparent"
      }`}
    >
      <motion.div
        aria-hidden
        className="absolute inset-x-0 top-0 h-0.5 origin-left bg-accent"
        style={{ scaleX: reduced ? scrollYProgress : progress }}
      />
      <nav
        aria-label="Main"
        className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6"
      >
        <a href="#top" className="text-[15px] font-semibold tracking-tight text-ink">
          {BRAND.name}
        </a>
        <div className="flex items-center gap-5 text-sm text-muted">
          <a href="#how-it-works" className="hover:text-ink">
            How it works
          </a>
          <a href="#faq" className="hidden hover:text-ink sm:inline">
            FAQ
          </a>
          <a href={BRAND.githubUrl} className="hover:text-ink" rel="noopener noreferrer">
            GitHub
          </a>
        </div>
      </nav>
    </motion.header>
  );
}
