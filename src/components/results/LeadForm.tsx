"use client";

import { Check, Link2 } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { api } from "@/lib/api-client";
import { leadOutcome, SPEND_BANDS } from "@/lib/leads";
import type { EnsureResult } from "@/lib/report-link";
import { Button, Field, Select, TextInput } from "../ui";

/**
 * Email capture, shown only after results. Email is required and everything else is optional.
 * With `offerCall`, a second button also asks Meterline for a call; nothing is ticked in advance.
 */
export function LeadForm({
  getReport,
  offerCall = false,
}: {
  /** Creates (or reuses) the public report the email links to. Called on submit, not before. */
  getReport: () => Promise<EnsureResult>;
  offerCall?: boolean;
}) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState("");
  const [website, setWebsite] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ field: "email" | "form"; text: string }>();
  const [done, setDone] = useState<{ text: string; link?: string; note?: string }>();
  const [copied, setCopied] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const button = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const wantsCall = offerCall && button?.value === "call";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError({ field: "email", text: "Please enter a valid email." });
      document.getElementById(`${id}-email`)?.focus();
      return;
    }
    setError(undefined);
    setSending(true);
    try {
      const report = await getReport();
      if (!report.ok) {
        setError({ field: "form", text: report.message });
        return;
      }
      const res = await api.lead({
        reportId: report.ref.id,
        email: email.trim(),
        company: company.trim() || undefined,
        role: role.trim() || undefined,
        spendBand: spendBand || undefined,
        wantsCall,
        website,
      });
      if (!res.ok) {
        setError({ field: "form", text: res.message });
        return;
      }
      const o = leadOutcome({ ...res, email: email.trim(), wantsCall });
      setDone({ text: o.text, link: o.showLink ? res.reportUrl : undefined, note: o.note });
    } finally {
      setSending(false);
    }
  }

  async function copyLink(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link", link);
    }
  }

  if (done) {
    return (
      <div role="status" className="flex flex-col items-start gap-3">
        <p>{done.text}</p>
        {done.link && (
          <>
            <a href={done.link} className="link break-all">
              {done.link}
            </a>
            <Button type="button" variant="secondary" onClick={() => copyLink(done.link!)}>
              {copied ? <Check size={16} aria-hidden /> : <Link2 size={16} aria-hidden />}
              {copied ? "Copied" : "Copy link"}
            </Button>
          </>
        )}
        {done.note && <p>{done.note}</p>}
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="relative flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Work email"
          htmlFor={`${id}-email`}
          error={error?.field === "email" ? error.text : undefined}
        >
          <TextInput
            id={`${id}-email`}
            type="email"
            autoComplete="email"
            required
            value={email}
            invalid={error?.field === "email"}
            aria-describedby={error?.field === "email" ? `${id}-email-error` : undefined}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(undefined);
            }}
            placeholder="you@company.com"
          />
        </Field>
        <Field label="Company (optional)" htmlFor={`${id}-company`}>
          <TextInput
            id={`${id}-company`}
            autoComplete="organization"
            value={company}
            maxLength={100}
            onChange={(e) => setCompany(e.target.value)}
          />
        </Field>
        <Field label="Role (optional)" htmlFor={`${id}-role`}>
          <TextInput
            id={`${id}-role`}
            autoComplete="organization-title"
            value={role}
            maxLength={100}
            onChange={(e) => setRole(e.target.value)}
          />
        </Field>
        <Field label="Monthly LLM spend (optional)" htmlFor={`${id}-spend`}>
          <Select
            id={`${id}-spend`}
            value={spendBand}
            onChange={(e) => setSpendBand(e.target.value)}
          >
            <option value="">Prefer not to say</option>
            {SPEND_BANDS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {/* Honeypot: hidden from people and assistive tech; bots fill it in. */}
      <div aria-hidden className="absolute -left-[9999px] size-0 overflow-hidden">
        <label htmlFor={`${id}-website`}>Website</label>
        <input
          id={`${id}-website`}
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>
      <div className="flex flex-wrap gap-3">
        {offerCall && (
          <Button type="submit" value="call" variant="gold" disabled={sending}>
            Ask Meterline for a call
          </Button>
        )}
        <Button
          type="submit"
          value="email"
          variant={offerCall ? "secondary" : "primary"}
          disabled={sending}
        >
          {sending ? "Sending…" : offerCall ? "Only email me the report" : "Email me this report"}
        </Button>
      </div>
      {error?.field === "form" && (
        <p role="alert" className="text-danger">
          {error.text}
        </p>
      )}
      <p className="text-sm text-muted">
        We store what you enter here with this workload, its names hidden. The report shows the
        standard scenarios, not your switches or test results.{" "}
        <Link href="/privacy" className="link">
          Privacy
        </Link>
      </p>
    </form>
  );
}
