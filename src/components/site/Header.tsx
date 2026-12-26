"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Wordmark } from "../Wordmark";

const LINKS = [
  { href: "/optimize", label: "Optimize" },
  { href: "/models", label: "Models" },
  { href: "/methodology", label: "Methodology" },
];

/** `overlay` floats on the landing scene; everywhere else it is a plain bar that stays put. */
export function Header({ overlay = false, active }: { overlay?: boolean; active?: string }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const sky = overlay && !open;
  const tone = sky ? "text-white/90 hover:text-white" : "text-ink/80 hover:text-ink";
  const links = LINKS.map((l) => (
    <li key={l.href}>
      <Link
        href={l.href}
        onClick={() => setOpen(false)}
        aria-current={active === l.href ? "page" : undefined}
        className={`flex min-h-11 items-center px-3 text-[15px] font-medium aria-[current=page]:underline aria-[current=page]:decoration-gold aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-8 ${tone}`}
      >
        {l.label}
      </Link>
    </li>
  ));

  return (
    <header
      className={
        overlay
          ? `on-sky absolute inset-x-0 top-0 z-40 ${open ? "bg-surface shadow-soft" : ""}`
          : "sticky top-0 z-40 border-b border-line bg-surface"
      }
    >
      <nav aria-label="Main" className="page flex h-16 items-center justify-between">
        <Link href="/" className="flex min-h-11 items-center" aria-label="Tokenfloor home">
          <Wordmark tone={sky ? "sky" : "light"} />
        </Link>
        <ul className="-mr-3 hidden items-center gap-2 sm:flex">{links}</ul>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="site-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((o) => !o)}
          className={`-mr-2 flex size-11 items-center justify-center sm:hidden ${tone}`}
        >
          {open ? <X aria-hidden /> : <Menu aria-hidden />}
        </button>
      </nav>
      {open && (
        <ul id="site-menu" className="border-t border-line px-1 pb-3 sm:hidden">
          {links}
        </ul>
      )}
    </header>
  );
}
