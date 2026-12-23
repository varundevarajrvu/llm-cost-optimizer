"use client";

import { Check, Link2 } from "lucide-react";
import { useId, useState } from "react";
import { api } from "@/lib/api-client";
import { leadOutcome, SPEND_BANDS } from "@/lib/leads";
import { Button, Field, Select, TextInput } from "../ui";

interface LeadFormProps {
  /** Creates (or reuses) the public report the email links to; called on submit. */
  getReportId: () => Promise<string | null>;
  wantsCall?: boolean;
  submitLabel?: string;
}

/** Email capture, shown only after results. Email is required; everything else is optional. */
export function LeadForm({
  getReportId,
  wantsCall = false,
  submitLabel = "Email me this report",
}: LeadFormProps) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState("");
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [message, setMessage] = useState("");
  const [outcome, setOutcome] = useState<{ link?: string; note?: string }>({});
  const [copied, setCopied] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setState("error");
      setMessage("Please enter a valid email.");
      return;
    }
    setState("sending");
    // The report is stored now, when the visitor asks for it, not when they calculated.
    const reportId = await getReportId();
    if (!reportId) {
      setState("error");
      setMessage("We couldn’t create the report link. Please try again.");
      return;
    }
    const res = await api.lead({
      reportId,
      email: email.trim(),
      company: company.trim() || undefined,
      role: role.trim() || undefined,
      spendBand: spendBand || undefined,
      wantsCall,
      website,
    });
    if (res.ok) {
      const o = leadOutcome({ ...res, email: email.trim(), wantsCall });
      setState("done");
      setMessage(o.text);
      setOutcome({ link: o.showLink ? res.reportUrl : undefined, note: o.note });
    } else {
      setState("error");
      setMessage(res.message);
    }
  }

  async function copyLink() {
    if (!outcome.link) return;
    try {
      await navigator.clipboard.writeText(outcome.link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link", outcome.link);
    }
  }

  if (state === "done") {
    return (
      <div role="status" aria-live="polite" className="flex flex-col gap-3 text-[15px] text-ink">
        <p>{message}</p>
        {outcome.link && (
          <div className="flex flex-wrap items-center gap-2">
            <a href={outcome.link} className="num break-all font-medium text-accent underline">
              {outcome.link}
            </a>
            <Button type="button" variant="secondary" onClick={copyLink}>
              {copied ? (
                <>
                  <Check size={16} aria-hidden /> Copied!
                </>
              ) : (
                <>
                  <Link2 size={16} aria-hidden /> Copy link
                </>
              )}
            </Button>
          </div>
        )}
        {outcome.note && <p>{outcome.note}</p>}
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Work email"
          htmlFor={`${id}-email`}
          error={state === "error" ? message : undefined}
        >
          <TextInput
            id={`${id}-email`}
            type="email"
            autoComplete="email"
            required
            value={email}
            invalid={state === "error"}
            onChange={(e) => setEmail(e.target.value)}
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
            placeholder="CTO, founding engineer…"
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
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor={`${id}-website`}>Website</label>
        <input
          id={`${id}-website`}
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={state === "sending"}>
          {state === "sending" ? "Sending…" : submitLabel}
        </Button>
        <p className="text-xs text-muted">
          We store your email with this report and nothing else. No newsletter unless you ask.
        </p>
      </div>
    </form>
  );
}
