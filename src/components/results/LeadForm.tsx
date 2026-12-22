"use client";

import { useId, useState } from "react";
import { api } from "@/lib/api-client";
import { SPEND_BANDS } from "@/lib/leads";
import { Button, Field, Select, TextInput } from "../ui";

interface LeadFormProps {
  reportId: string | null;
  wantsCall?: boolean;
  submitLabel?: string;
}

/** Email capture, shown only after results. Email is required; everything else is optional. */
export function LeadForm({
  reportId,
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

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!reportId) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setState("error");
      setMessage("Please enter a valid email.");
      return;
    }
    setState("sending");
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
      setState("done");
      setMessage(
        wantsCall
          ? "Thanks. Someone from Meterline will email you to find a time."
          : res.emailSent
            ? "Sent. Check your inbox (and spam, just in case)."
            : res.duplicate
              ? "You’ve already saved this report with that email."
              : res.emailRestricted
                ? "Saved. This demo can’t email outside addresses yet, so copy your link above to keep the report."
                : "Saved. We couldn’t send the email just now, but your link above works.",
      );
    } else {
      setState("error");
      setMessage(res.message);
    }
  }

  if (state === "done") {
    return (
      <p role="status" className="text-sm text-ink">
        {message}
      </p>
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
        <Button type="submit" disabled={!reportId || state === "sending"}>
          {state === "sending" ? "Sending…" : submitLabel}
        </Button>
        <p className="text-xs text-muted">
          We store your email with this report and nothing else. No newsletter unless you ask.
        </p>
      </div>
    </form>
  );
}
