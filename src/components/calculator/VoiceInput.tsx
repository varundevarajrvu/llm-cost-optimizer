"use client";

import { Mic, Square } from "lucide-react";
import { useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef, useState } from "react";
import { clock, listen, recogniserIn, speechLanguages } from "@/lib/speech";
import { Button, cx } from "../ui";

const BARS = [0.5, 0.9, 0.65, 1, 0.75, 0.95, 0.55];

/**
 * Speak instead of typing. The words land in the description box to be checked and edited, and go
 * through the same button and limits as typed text. Loaded only where the browser can listen.
 */
export function VoiceInput({ onUse }: { onUse: (text: string) => void }) {
  const [state, setState] = useState<"idle" | "listening" | "done">("idle");
  const [text, setText] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  const session = useRef<ReturnType<typeof listen> | null>(null);
  const reduced = useReducedMotion();
  const listening = state === "listening";

  useEffect(() => () => session.current?.cancel(), []);
  useEffect(() => {
    if (!listening) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [listening]);

  function start() {
    const Recogniser = recogniserIn(window);
    if (!Recogniser) return;
    setText("");
    setSeconds(0);
    setProblem(null);
    setState("listening");
    setAnnounce("Listening");
    session.current = listen({
      Recogniser,
      languages: speechLanguages(navigator.language),
      onText: setText,
      onDone: (p) => {
        setProblem(p);
        setState(p ? "idle" : "done");
        setAnnounce("Stopped");
      },
    });
  }

  function clear() {
    session.current?.cancel();
    setText("");
    setState("idle");
    if (listening) setAnnounce("Stopped");
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-12 flex-wrap items-center gap-3">
        <button
          type="button"
          aria-label={listening ? "Stop" : "Start speaking"}
          aria-pressed={listening}
          onClick={() => (listening ? session.current?.stop() : start())}
          className={cx(
            "round flex size-12 shrink-0 items-center justify-center rounded-full border",
            listening
              ? "border-accent bg-accent text-white"
              : "border-line bg-surface text-accent hover:bg-accent-soft",
          )}
        >
          {listening ? (
            <Square size={16} fill="currentColor" aria-hidden />
          ) : (
            <Mic size={20} aria-hidden />
          )}
        </button>
        {listening && (
          <span aria-hidden className="flex items-center gap-3">
            {reduced ? (
              <span className="flex items-center gap-2 text-sm">
                <span className="size-2.5 rounded-full bg-accent" /> Listening
              </span>
            ) : (
              <span className="flex h-6 items-center gap-1">
                {BARS.map((peak, i) => (
                  <m.span
                    key={i}
                    className="h-6 w-1 rounded-full bg-accent"
                    initial={{ scaleY: 0.2 }}
                    animate={{ scaleY: [0.2, peak, 0.2] }}
                    transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.1 }}
                  />
                ))}
              </span>
            )}
          </span>
        )}
        {state !== "idle" && (
          <span className="num text-sm text-muted">
            <span className="sr-only">Time spoken: </span>
            {clock(seconds)}
          </span>
        )}
        {state === "idle" && !problem && (
          <span aria-hidden className="text-sm text-muted">
            Or say it out loud
          </span>
        )}
        {state === "done" && (
          <>
            <Button type="button" variant="ghost" onClick={clear}>
              Discard
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                onUse(text);
                clear();
              }}
            >
              Use text
            </Button>
          </>
        )}
      </div>
      {text && (
        <p className="max-h-40 overflow-y-auto rounded-control bg-bg px-3 py-2.5 text-sm">{text}</p>
      )}
      {problem && (
        <p role="alert" className="text-sm text-danger">
          {problem}
        </p>
      )}
      <p aria-live="polite" className="sr-only">
        {announce}
      </p>
    </div>
  );
}
