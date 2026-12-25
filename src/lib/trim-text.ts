/**
 * Tokenfloor's own conservative cleanup. It only removes things that carry no information:
 * repeated paragraphs, padding phrases and stray whitespace. No model is involved, so the same
 * text always gives the same result. This is not LLMLingua, which drops words by importance.
 * Code fences are copied through untouched.
 */

export interface TrimRules {
  whitespace: boolean;
  repeats: boolean;
  padding: boolean;
}
export const ALL_RULES: TrimRules = { whitespace: true, repeats: true, padding: true };

const PADDING: [RegExp, string][] = [
  [/\b(?:please note that|it is (?:very )?important (?:to note )?that|note that)\s+/gi, ""],
  [/\bplease (?:make sure|ensure) (?:that )?(?:you )?(?:always )?/gi, "always "],
  [/\bin order to\b/gi, "to"],
  [/\bdue to the fact that\b/gi, "because"],
  [/\bat this point in time\b/gi, "now"],
  [/\bin the event that\b/gi, "if"],
  [/\ba (?:large|vast) number of\b/gi, "many"],
  [/\bat all times\b/gi, "always"],
  [/\b(?:kindly|basically|actually|essentially)\s+/gi, ""],
  [/\bplease\s+/gi, ""],
];

const upperFirst = (s: string) =>
  s.replace(/^(\s*(?:[-*]\s+|\d+\.\s+|#+\s+)?)([a-z])/, (_, a, b) => a + b.toUpperCase());

function cleanLine(line: string, rules: TrimRules): string {
  let out = line;
  if (rules.padding) {
    for (const [re, to] of PADDING) out = out.replace(re, to);
    // Removing an opener leaves a sentence starting in lower case.
    out = out.replace(/([.!?]\s+)([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
    if (/^\s*(?:[-*]\s+|\d+\.\s+|#+\s+)?[A-Z]/.test(line)) out = upperFirst(out);
  }
  if (rules.whitespace) out = out.replace(/(\S)[ \t]{2,}/g, "$1 ").replace(/[ \t]+$/, "");
  return out;
}

export interface TrimmedLine {
  before: string;
  /** null = the line was removed. */
  after: string | null;
}

export function trimText(text: string, rules: TrimRules = ALL_RULES) {
  const lines: TrimmedLine[] = [];
  const seen = new Set<string>();
  let fenced = false;
  let blank = false;
  for (const before of text.replace(/\r\n?/g, "\n").split("\n")) {
    if (/^\s*(```|~~~)/.test(before)) {
      fenced = !fenced;
      blank = false;
      lines.push({ before, after: before });
      continue;
    }
    if (fenced) {
      lines.push({ before, after: before });
      continue;
    }
    if (before.trim() === "") {
      const drop = rules.whitespace && blank;
      lines.push({ before, after: drop ? null : before.trim() === before ? before : "" });
      blank = true;
      continue;
    }
    const key = before.trim().replace(/\s+/g, " ").toLowerCase();
    // Short lines ("- yes", "|---|") can repeat for a reason; only long ones count as copies.
    if (rules.repeats && key.length >= 25 && seen.has(key)) {
      lines.push({ before, after: null });
      continue;
    }
    seen.add(key);
    blank = false;
    lines.push({ before, after: cleanLine(before, rules) });
  }
  return {
    lines,
    text: lines
      .filter((l) => l.after !== null)
      .map((l) => l.after)
      .join("\n")
      .trim(),
  };
}
