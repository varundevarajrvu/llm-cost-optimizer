import Link from "next/link";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";

export default function NotFound() {
  return (
    <>
      <Header />
      <main className="page flex min-h-[60vh] flex-col justify-center py-16">
        <h1 className="font-display text-4xl sm:text-5xl">This page isn’t here</h1>
        <p className="mt-3 max-w-[50ch] text-lg text-muted">
          If you followed a report link, check that all 12 characters after /r/ were copied.
        </p>
        <Link
          href="/optimize"
          className="mt-8 inline-flex min-h-12 w-fit items-center rounded-control bg-gold px-6 font-semibold text-ink hover:bg-gold-hover"
        >
          Start optimizing
        </Link>
      </main>
      <Footer />
    </>
  );
}
