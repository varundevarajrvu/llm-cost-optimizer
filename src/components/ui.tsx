"use client";

import { useId, useState } from "react";
import { parseHumanNumber } from "@/lib/parse-number";

export function cx(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
};

export function Button({ variant = "primary", className, ...props }: ButtonProps) {
  return (
    <button
      {...props}
      className={cx(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] px-5 text-base font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" && "bg-accent text-white hover:bg-accent-hover",
        variant === "secondary" && "border border-line bg-surface text-ink hover:bg-bg",
        variant === "ghost" && "text-muted hover:bg-line/50 hover:text-ink",
        className,
      )}
    />
  );
}

export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      {...props}
      className={cx("rounded-[10px] border border-line bg-surface shadow-soft", className)}
    />
  );
}

/** Small uppercase section label. */
export function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">{children}</p>;
}

/** Marks a value the AI intake guessed rather than read from the user's text. */
export function InferredPill({ reason }: { reason: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-describedby={id}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="rounded-full border border-accent px-2 py-px text-xs font-medium leading-4 text-accent"
      >
        inferred
      </button>
      <span
        id={id}
        role="tooltip"
        className={cx(
          "absolute bottom-full left-0 z-20 mb-1.5 w-64 rounded-[10px] bg-ink px-3 py-2 text-xs text-white shadow-soft",
          open ? "block" : "sr-only",
        )}
      >
        {reason || "Not stated in your description, so we assumed this value. Check it."}
      </span>
    </span>
  );
}

interface FieldProps {
  label: string;
  htmlFor: string;
  helper?: React.ReactNode;
  error?: string;
  inferred?: string;
  children: React.ReactNode;
}

export function Field({ label, htmlFor, helper, error, inferred, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <label htmlFor={htmlFor} className="text-[15px] font-medium text-ink">
          {label}
        </label>
        {inferred !== undefined && <InferredPill reason={inferred} />}
      </div>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="text-xs text-danger">
          {error}
        </p>
      ) : helper ? (
        <p id={`${htmlFor}-help`} className="text-xs text-muted">
          {helper}
        </p>
      ) : null}
    </div>
  );
}

const inputBase =
  "h-11 w-full rounded-[10px] border bg-surface px-3 text-base text-ink placeholder:text-muted/70 focus-visible:outline-2";

const formatInt = (n: number) =>
  Number.isFinite(n) ? new Intl.NumberFormat("en-US").format(n) : "";

interface NumberInputProps {
  id: string;
  value: number;
  onChange: (value: number) => void;
  suffix?: string;
  /** Unit for the "= 40,000 …" confirmation, e.g. "requests". */
  unit?: string;
  invalid?: boolean;
  describedBy?: string;
}

/**
 * Count input that accepts what people type ("40k", "1.2M", "2 lakh"), shows the number it
 * understood, and reports anything it can't read instead of silently stripping characters.
 */
export function NumberInput({
  id,
  value,
  onChange,
  suffix,
  unit,
  invalid,
  describedBy,
}: NumberInputProps) {
  // null = not editing: show the formatted value. A string = exactly what the user typed.
  const [text, setText] = useState<string | null>(null);
  const parsed = text === null ? null : parseHumanNumber(text);
  const error = parsed && !parsed.ok ? parsed.error : null;
  const understood =
    parsed &&
    parsed.ok &&
    parsed.value !== null &&
    text!.replace(/[,\s]/g, "") !== String(parsed.value)
      ? `= ${formatInt(parsed.value)}${unit ? ` ${unit}` : ""}`
      : null;
  const noteId = `${id}-parsed`;

  return (
    <div>
      <div className="relative">
        <input
          id={id}
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          value={text ?? formatInt(value)}
          aria-invalid={invalid || !!error || undefined}
          aria-describedby={
            [describedBy, error || understood ? noteId : null].filter(Boolean).join(" ") ||
            undefined
          }
          onChange={(e) => {
            const next = e.target.value;
            setText(next);
            const result = parseHumanNumber(next);
            onChange(result.ok && result.value !== null ? result.value : NaN);
          }}
          onBlur={() => {
            // Once the value is valid, show it formatted; keep the raw text if it isn't.
            if (parsed && parsed.ok) setText(null);
          }}
          className={cx(
            inputBase,
            "num",
            suffix && "pr-32",
            invalid || error ? "border-danger" : "border-line",
          )}
        />
        {suffix && (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted">
            {suffix}
          </span>
        )}
      </div>
      {(error || understood) && (
        <p
          id={noteId}
          aria-live="polite"
          className={cx("num mt-1 text-sm", error ? "text-danger" : "text-accent")}
        >
          {error ?? understood}
        </p>
      )}
    </div>
  );
}

interface PercentFieldProps {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  /** Highest allowed value; anything above is capped with a visible note. */
  max?: number;
  capNote?: string;
  describedBy?: string;
}

/** Slider and number box kept in sync. Values above `max` are capped, and the user is told. */
export function PercentInput({
  id,
  label,
  value,
  onChange,
  max = 100,
  capNote,
  describedBy,
}: PercentFieldProps) {
  const [capped, setCapped] = useState(false);
  const set = (n: number) => {
    const rounded = Math.max(0, Math.round(n));
    setCapped(rounded > max);
    onChange(Math.min(max, rounded));
  };
  return (
    <div>
      <div className="flex items-center gap-3">
        <input
          type="range"
          min={0}
          max={max}
          step={5}
          value={Number.isFinite(value) ? value : 0}
          aria-label={label}
          onChange={(e) => set(Number(e.target.value))}
          className="h-1.5 flex-1 cursor-pointer accent-[var(--accent)]"
        />
        <div className="ring-wrap flex h-11 w-24 items-center rounded-[10px] border border-line bg-surface px-3 focus-within:outline-2 focus-within:outline-[var(--focus)]">
          <input
            id={id}
            inputMode="numeric"
            value={Number.isFinite(value) ? String(value) : ""}
            aria-describedby={describedBy}
            onChange={(e) => {
              const digits = e.target.value.replace(/[^\d]/g, "");
              set(digits === "" ? 0 : Number(digits));
            }}
            className="num h-full w-full min-w-0 bg-transparent text-right text-base text-ink outline-none"
          />
          <span aria-hidden className="text-base text-ink">
            %
          </span>
        </div>
      </div>
      {capped && (
        <p aria-live="polite" className="mt-1 text-sm text-warn">
          Capped at {max}%{capNote ? `: ${capNote}` : "."}
        </p>
      )}
    </div>
  );
}

export function Select(
  props: React.SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean },
) {
  const { invalid, className, ...rest } = props;
  return (
    <select
      {...rest}
      aria-invalid={invalid || undefined}
      className={cx(inputBase, invalid ? "border-danger" : "border-line", "pr-8", className)}
    />
  );
}

export function TextInput(
  props: React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean },
) {
  const { invalid, className, ...rest } = props;
  return (
    <input
      {...rest}
      aria-invalid={invalid || undefined}
      className={cx(inputBase, invalid ? "border-danger" : "border-line", className)}
    />
  );
}
