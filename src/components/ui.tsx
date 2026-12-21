"use client";

import { useId, useState } from "react";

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
        "inline-flex items-center justify-center gap-2 rounded-[6px] px-4 py-2.5 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" && "bg-accent text-white hover:bg-[#0b5d57]",
        variant === "secondary" && "border border-line bg-surface text-ink hover:bg-bg",
        variant === "ghost" && "text-muted hover:bg-line/50 hover:text-ink",
        className,
      )}
    />
  );
}

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      className={cx("rounded-[8px] border border-line bg-surface shadow-soft", className)}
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
        className="rounded-full border border-accent px-2 py-px text-[11px] font-medium leading-4 text-accent"
      >
        inferred
      </button>
      <span
        id={id}
        role="tooltip"
        className={cx(
          "absolute bottom-full left-0 z-20 mb-1.5 w-64 rounded-[6px] bg-ink px-3 py-2 text-xs text-white shadow-soft",
          open ? "block" : "sr-only",
        )}
      >
        {reason || "Guessed from your description. Check it."}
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
        <label htmlFor={htmlFor} className="text-sm font-medium text-ink">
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
  "w-full rounded-[6px] border bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted/70 focus-visible:outline-2";

const formatInt = (n: number) =>
  Number.isFinite(n) ? new Intl.NumberFormat("en-US").format(n) : "";

interface NumberInputProps {
  id: string;
  value: number;
  onChange: (value: number) => void;
  suffix?: string;
  invalid?: boolean;
  describedBy?: string;
}

/** Integer input that shows thousand separators while typing and a unit suffix. */
export function NumberInput({
  id,
  value,
  onChange,
  suffix,
  invalid,
  describedBy,
}: NumberInputProps) {
  return (
    <div className="relative">
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        value={formatInt(value)}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={(e) => {
          const digits = e.target.value.replace(/[^\d]/g, "");
          onChange(digits === "" ? NaN : Number(digits));
        }}
        className={cx(
          inputBase,
          "num text-right",
          suffix && "pr-28",
          invalid ? "border-danger" : "border-line",
        )}
      />
      {suffix && (
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted">
          {suffix}
        </span>
      )}
    </div>
  );
}

interface PercentFieldProps {
  id: string;
  value: number;
  onChange: (value: number) => void;
  describedBy?: string;
}

/** Slider and number box kept in sync, 0–100. */
export function PercentInput({ id, value, onChange, describedBy }: PercentFieldProps) {
  const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));
  return (
    <div className="flex items-center gap-3">
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => onChange(clamp(Number(e.target.value)))}
        className="h-1.5 flex-1 cursor-pointer accent-[var(--accent)]"
        tabIndex={-1}
        aria-hidden
      />
      <div className="relative w-24">
        <input
          id={id}
          inputMode="numeric"
          value={Number.isFinite(value) ? String(value) : ""}
          aria-describedby={describedBy}
          onChange={(e) => {
            const digits = e.target.value.replace(/[^\d]/g, "");
            onChange(digits === "" ? 0 : clamp(Number(digits)));
          }}
          className={cx(inputBase, "num border-line pr-7 text-right")}
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted">
          %
        </span>
      </div>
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
