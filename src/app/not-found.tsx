import Link from "next/link";
import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Sections";
import { BRAND } from "@/lib/brand";

export default function NotFound() {
  return (
    <>
      <Header />
      <main className="page section flex min-h-[60vh] flex-col justify-center">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">404</p>
        <h1 className="mt-2 font-display text-4xl text-ink">Nothing here.</h1>
        <p className="mt-3 text-muted">
          This page or report doesn’t exist. Report links are 12 characters long; check that the
          whole link was copied.
        </p>
        <Link
          href="/#calculate"
          className="mt-8 inline-flex min-h-12 w-fit items-center rounded-[10px] bg-accent px-6 font-semibold text-white hover:bg-accent-hover"
        >
          Run your own numbers on {BRAND.name}
        </Link>
      </main>
      <Footer />
    </>
  );
}
