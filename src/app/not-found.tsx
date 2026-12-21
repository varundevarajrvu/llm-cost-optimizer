import Link from "next/link";
import { Wordmark } from "@/components/Wordmark";
import { BRAND } from "@/lib/brand";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col justify-center px-4 sm:px-6">
      <Link href="/" className="mb-10 inline-flex min-h-11 w-fit items-center">
        <Wordmark />
      </Link>
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">404</p>
      <h1 className="mt-2 font-serif text-5xl text-ink">Nothing here.</h1>
      <p className="mt-3 text-muted">
        This page or report doesn&apos;t exist. Report links are 12 characters long; check that the
        whole link was copied.
      </p>
      <Link
        href="/#calculate"
        className="mt-8 w-fit rounded-[6px] bg-accent px-5 py-3 text-sm font-semibold text-white hover:bg-[#0b5d57]"
      >
        Run your own numbers on {BRAND.name}
      </Link>
    </main>
  );
}
