/**
 * Parse what people actually type into a count field: "40000", "40,000", "40k", "1.2M",
 * "2 lakh", "2e5". Never guesses silently: anything it can't read, any negative number and any
 * fraction comes back as an error the form can show.
 */

export type ParsedNumber =
  { ok: true; value: number } | { ok: false; error: string } | { ok: true; value: null }; // empty field

const SUFFIXES: [RegExp, number][] = [
  [/^(k|thousand)$/, 1e3],
  [/^(lakh|lakhs|lac|lacs)$/, 1e5],
  [/^(m|mn|mil|million|millions)$/, 1e6],
  [/^(cr|crore|crores)$/, 1e7],
  [/^(b|bn|billion|billions)$/, 1e9],
];

export function parseHumanNumber(raw: string): ParsedNumber {
  const text = raw
    .trim()
    .toLowerCase()
    .replace(/[,_\s]/g, "");
  if (text === "") return { ok: true, value: null };
  if (/^[-−]/.test(text)) return { ok: false, error: "Must be a positive number." };

  const match = text.match(/^(\d*\.?\d+(?:e\d+)?)([a-z]*)$/);
  if (!match) return { ok: false, error: "Not a number we can read. Try 40000 or 40k." };

  const [, numberPart, suffix] = match;
  let multiplier = 1;
  if (suffix) {
    const found = SUFFIXES.find(([re]) => re.test(suffix));
    if (!found) return { ok: false, error: `Unknown unit "${suffix}". Use k, M, B or lakh.` };
    multiplier = found[1];
  }

  const value = Number(numberPart) * multiplier;
  if (!Number.isFinite(value)) return { ok: false, error: "That number is too large." };
  // Floating maths: 1.2 × 1e6 = 1199999.9999999998, so round tiny errors before checking.
  const rounded = Math.round(value);
  if (Math.abs(value - rounded) > 1e-6) return { ok: false, error: "Use a whole number." };
  return { ok: true, value: rounded };
}
