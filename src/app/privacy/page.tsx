import type { Metadata } from "next";
import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Sections";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: `Privacy: what happens to what you type · ${BRAND.name}`,
  description: "What the calculator keeps, what it sends, and which services handle it.",
  alternates: { canonical: "/privacy" },
};

/** Every line here describes what the code does today; change them together. */
const SECTIONS: { title: string; points: string[] }[] = [
  {
    title: "When you use the calculator",
    points: [
      "Calculating happens in your browser. Your form and last result are saved in your browser’s local storage, on your device.",
      "No analytics or advertising trackers are used.",
    ],
  },
  {
    title: "When you use plain English",
    points: [
      "Your text is sent to our server, then to an AI model run on Groq, which turns it into form fields. If a backup AI provider is configured, a request may go there when Groq is busy.",
      "We don’t save your text or write it to our logs. The form fields read from it can stay in server memory for a short while, so the same text isn’t processed twice.",
      "The AI provider handles the text under its own terms. Don’t include keys, customer data or internal names.",
    ],
  },
  {
    title: "When you share, email or sign up",
    points: [
      "A share link stores your workload and results in our database (Supabase). Anyone with the link can open it. Line names are replaced before upload unless you choose to show them.",
      "Emailing a report or asking for a call stores your email address and anything else you fill in (company, role, spend band). It is never shown on the public report.",
      "Price-drop alerts store your email address and the models you use, until you unsubscribe.",
      "Emails are sent through Resend.",
    ],
  },
  {
    title: "Behind the scenes",
    points: [
      "The site is hosted on Vercel, which keeps standard request logs.",
      "To limit abuse we store a salted hash of your IP address, not the address itself.",
      "This is a prototype: stored reports and sign-ups don’t expire automatically, and there is no self-service deletion yet.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <>
      <Header />
      <main className="page section">
        <h1 className="font-display text-5xl leading-none text-ink">Privacy</h1>
        <p className="mt-4 max-w-[65ch] text-lg text-ink/80">
          {BRAND.name} is a prototype. This is what it does with what you type.
        </p>
        {SECTIONS.map((s) => (
          <section key={s.title} className="mt-10">
            <h2 className="font-display text-2xl text-ink">{s.title}</h2>
            <ul className="mt-3 flex max-w-[65ch] list-disc flex-col gap-2 pl-5 text-ink/80">
              {s.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </section>
        ))}
      </main>
      <Footer />
    </>
  );
}
