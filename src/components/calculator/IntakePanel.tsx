"use client";

import { motion } from "motion/react";
import dynamic from "next/dynamic";
import { useId, useState, useSyncExternalStore } from "react";
import { MAX_INTAKE_CHARS } from "@/intake/schema";
import { api } from "@/lib/api-client";
import { addSpoken, recogniserIn } from "@/lib/speech";
import type { DraftLine } from "@/lib/workload-draft";
import { Button } from "../ui";

/** Downloaded only by browsers that can turn speech into text. */
const VoiceInput = dynamic(() => import("./VoiceInput").then((m) => m.VoiceInput), { ssr: false });
const never = () => () => {};

const EXAMPLE =
  "We run a support bot on GPT-4o, about 40k chats a month with a long system prompt, and a nightly job that tags 200k tickets.";

interface IntakePanelProps {
  enabled: boolean;
  /** Prefilled description (from a preset). The parent remounts the panel to apply a new one. */
  defaultText?: string;
  onExtracted: (lines: DraftLine[], repairedFields: number) => void;
  onFailed: (message: string) => void;
}

export function IntakePanel({
  enabled,
  defaultText = "",
  onExtracted,
  onFailed,
}: IntakePanelProps) {
  const id = useId();
  const [text, setText] = useState(defaultText);
  const [website, setWebsite] = useState("");
  const [loading, setLoading] = useState(false);
  const canSpeak = useSyncExternalStore(
    never,
    () => recogniserIn(window) !== null,
    () => false,
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || loading) return;
    setLoading(true);
    const res = await api.intake(text, website);
    setLoading(false);
    if (res.ok) onExtracted(res.lines, res.repairedFields);
    else onFailed(res.message);
  }

  if (!enabled) {
    return (
      <p className="rounded-control border border-warn/30 bg-gold-soft p-4 text-sm text-ink">
        Plain-English input is switched off right now. The manual form gives exactly the same
        results.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="relative flex flex-col gap-3" aria-busy={loading}>
      {loading && (
        <div
          className="absolute inset-x-0 -top-px h-0.5 overflow-hidden rounded-full bg-line"
          aria-hidden
        >
          <motion.div
            className="h-full w-1/3 bg-accent"
            initial={{ x: "-100%" }}
            animate={{ x: "300%" }}
            transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
          />
        </div>
      )}
      <label htmlFor={`${id}-text`} className="text-sm font-medium text-ink">
        Describe your LLM usage
      </label>
      <textarea
        id={`${id}-text`}
        rows={5}
        maxLength={MAX_INTAKE_CHARS}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={EXAMPLE}
        aria-describedby={`${id}-help`}
        className="w-full resize-y rounded-control border border-line bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-muted/70"
      />
      {canSpeak && !loading && (
        <VoiceInput onUse={(spoken) => setText((t) => addSpoken(t, spoken, MAX_INTAKE_CHARS))} />
      )}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <input
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p id={`${id}-help`} className="text-xs text-muted">
          Models, volumes, prompt length, what it’s for. We turn it into editable lines; you check
          them before anything is calculated.{" "}
          <span className="num">
            {text.length.toLocaleString("en-US")} / {MAX_INTAKE_CHARS.toLocaleString("en-US")}
          </span>
        </p>
        <div className="flex items-center gap-3">
          {loading && (
            <span role="status" className="text-sm text-muted">
              Reading your workload…
            </span>
          )}
          <Button type="submit" disabled={loading || !text.trim()}>
            Read my workload
          </Button>
        </div>
      </div>
    </form>
  );
}
