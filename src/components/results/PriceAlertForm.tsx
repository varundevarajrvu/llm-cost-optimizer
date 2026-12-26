"use client";

import { useId, useState } from "react";
import { api } from "@/lib/api-client";
import { Button, TextInput } from "../ui";

/** "Tell me when prices drop for my stack", for users we couldn't save money for. */
export function PriceAlertForm({ modelIds }: { modelIds: string[] }) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const res = await api.alert({ email: email.trim(), modelIds, website });
    if (res.ok) {
      setState("done");
      setMessage(
        res.duplicate
          ? "You’re already signed up. We’ll email you when a price on your stack drops."
          : res.emailed
            ? "Done. We’ve sent a confirmation, and we’ll email you when a price on your stack drops."
            : "Done. We’ll email you when a price on your stack drops.",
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
    <form onSubmit={submit} noValidate className="flex flex-col gap-2 sm:flex-row sm:items-start">
      <div className="flex-1">
        <label htmlFor={`${id}-email`} className="sr-only">
          Email for price-drop alerts
        </label>
        <TextInput
          id={`${id}-email`}
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          value={email}
          invalid={state === "error"}
          aria-describedby={state === "error" ? `${id}-err` : undefined}
          onChange={(e) => setEmail(e.target.value)}
        />
        {state === "error" && (
          <p id={`${id}-err`} className="mt-1 text-xs text-danger">
            {message}
          </p>
        )}
      </div>
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <input
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>
      <Button type="submit" disabled={state === "sending"}>
        Tell me when prices drop
      </Button>
    </form>
  );
}
