import type { Metadata } from "next";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: `Privacy: what happens to what you type · ${BRAND.name}`,
  description: "What stays in your browser, what gets sent, and which services handle it.",
  alternates: { canonical: "/privacy" },
};

/** Every line here describes what the code does today; change them together. */
const SECTIONS: { title: string; points: string[] }[] = [
  {
    title: "What stays in your browser",
    points: [
      "Every calculation. Your workloads, switches and test results are saved in local storage on your device. “Clear my data” on the Workload tab removes them.",
      "Usage exports, prompts, documents and questions you open or paste into the tools. They are read on your device, never uploaded and not saved.",
      "Downloads. CSV, JSON and config files are made on your device.",
      "There are no analytics or advertising trackers.",
    ],
  },
  {
    title: "When you choose “Describe it”",
    points: [
      "Your text is sent to our server, then to an AI model run on Groq, which turns it into form fields. If a backup AI provider is configured, a request may go there when Groq is busy.",
      "If you speak instead of typing, your browser turns the speech into text. No sound is sent to our server. Some browsers send the audio to their own speech service, and Chrome does. Nothing goes further until you press “Read my workload”.",
      "We don’t save your text or write it to our logs. The form fields read from it can stay in server memory for a short while, so the same text isn’t processed twice.",
      "The AI provider handles the text under its own terms. Leave out keys, customer data and internal names.",
    ],
  },
  {
    title: "When you create a share link",
    points: [
      "Your workload and its results are stored in our database (Supabase), and anyone with the link can open them. Workload names are replaced before upload unless you choose to show them.",
      "Your switches, test results and imported files are not included.",
      "Shared and emailed reports don’t expire, and there is no self-service deletion yet.",
    ],
  },
  {
    title: "When you email yourself a report or ask for a call",
    points: [
      "Your email, and the company, role and spend band if you fill them in, are stored in our database next to the report. They never appear on the public report page.",
      "The email itself is sent by Resend. The report link in it opens for anyone who has it, with workload names hidden.",
      "Meterline is a fictional company from the assignment this site was built for. Call requests go to the person who made the site, not to a sales team.",
    ],
  },
  {
    title: "When you ask about price drops",
    points: [
      "Your email and the names of the models you use are stored, and nothing about your workload.",
      "The confirmation email has a one-click unsubscribe link, which deletes your sign-up.",
    ],
  },
  {
    title: "Behind the scenes",
    points: [
      "The site is hosted on Vercel, which keeps standard request logs.",
      "To limit abuse of the AI, sharing and email features, we store a salted hash of your IP address, not the address itself.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <>
      <Header />
      <main className="page py-10 sm:py-14">
        <h1 className="font-display text-4xl sm:text-5xl">Privacy</h1>
        <p className="mt-4 max-w-[65ch] text-lg text-muted">
          Most of {BRAND.name} runs on your own device. These are the exceptions.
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
