/**
 * Verifies the required Markdown files exist at the repo root and that BUILD_LOG.md uses the
 * required entry format. Word-count ranges are reported always and enforced with --strict
 * (run that before submitting): npm run check-docs -- --strict
 */
import { existsSync, readFileSync } from "node:fs";
import { ENDPOINTS } from "../src/data/endpoints";
import { MAX_PRICE_AGE_DAYS, staleRows } from "../src/data/freshness";
import { MODELS } from "../src/data/pricing";

interface DocRule {
  file: string;
  minWords?: number;
  maxWords?: number;
}

const DOCS: DocRule[] = [
  { file: "README.md" },
  { file: "ARCHITECTURE.md" },
  { file: "DEVLOG.md" },
  { file: "BUILD_LOG.md" },
  { file: "RETRO.md", minWords: 750, maxWords: 2000 },
  { file: "TESTS.md" },
  { file: "PRICING_SOURCES.md" },
  { file: "MODEL_TIERS.md" },
  { file: "PROMPTS.md" },
  { file: "GTM.md", minWords: 300, maxWords: 700 },
  { file: "UNIT_ECONOMICS.md", minWords: 300, maxWords: 700 },
  { file: "CUSTOMER_CONVERSATIONS.md", minWords: 450 },
  { file: "USER_INTERVIEWS.md", minWords: 450 },
  { file: "LANDING_COPY.md" },
  { file: "METRICS.md", minWords: 200, maxWords: 500 },
];

const strict = process.argv.includes("--strict");
const errors: string[] = [];
const warnings: string[] = [];

const wordCount = (text: string) =>
  text
    .replace(/<!--[\s\S]*?-->/g, "")
    .split(/\s+/)
    .filter((w) => /[A-Za-z0-9]/.test(w)).length;

for (const doc of DOCS) {
  if (!existsSync(doc.file)) {
    errors.push(`${doc.file} is missing`);
    continue;
  }
  const words = wordCount(readFileSync(doc.file, "utf8"));
  const tooFew = doc.minWords !== undefined && words < doc.minWords;
  const tooMany = doc.maxWords !== undefined && words > doc.maxWords;
  if (tooFew || tooMany) {
    const msg = `${doc.file}: ${words} words, expected ${doc.minWords ?? 0}–${doc.maxWords ?? "∞"}`;
    (strict ? errors : warnings).push(msg);
  }
}

// Placeholders mean an unfinished answer. DEVLOG.md is a dated record and may mention them.
const PLACEHOLDER = /\[Varun\b|\bVIDEO_URL\b|\bTODO|\bDRAFT\b/g;
for (const { file } of DOCS) {
  if (file === "DEVLOG.md" || !existsSync(file)) continue;
  const found = readFileSync(file, "utf8").match(PLACEHOLDER);
  if (found) {
    const msg = `${file}: ${found.length} unfinished (${[...new Set(found)].join(", ")})`;
    (strict ? errors : warnings).push(msg);
  }
}

if (!existsSync(".github/workflows/ci.yml")) errors.push(".github/workflows/ci.yml is missing");

// The generated docs must cover every model the engine prices; a stale doc fails CI.
// PRICING_SOURCES.md lists models by id ("- gpt-4o (legacy: …): input $2.5 …"), MODEL_TIERS.md
// by name in a table row. (Fix with: npm run gen:docs)
type Model = (typeof MODELS)[number];
const COVERAGE: [string, (line: string, m: Model) => boolean][] = [
  [
    "PRICING_SOURCES.md",
    (line, m) =>
      line.startsWith(`- ${m.modelId}: input `) ||
      (line.startsWith(`- ${m.modelId} (`) && line.includes("): input ")),
  ],
  ["MODEL_TIERS.md", (line, m) => line.startsWith(`| ${m.displayName} `)],
];
for (const [doc, isEntry] of COVERAGE) {
  if (!existsSync(doc)) continue;
  const lines = readFileSync(doc, "utf8").split("\n");
  const missing = MODELS.filter((m) => !lines.some((l) => isEntry(l, m))).map((m) => m.modelId);
  if (missing.length > 0) {
    errors.push(`${doc} is missing ${missing.join(", ")} (run npm run gen:docs)`);
  }
}

const priceDoc = existsSync("PRICING_SOURCES.md") ? readFileSync("PRICING_SOURCES.md", "utf8") : "";
for (const e of ENDPOINTS) {
  if (
    !priceDoc.includes(
      `- ${e.model} on ${e.host}: input $${e.inputPer1M} / output $${e.outputPer1M} `,
    )
  )
    errors.push(`PRICING_SOURCES.md is missing ${e.model} on ${e.host} (run npm run gen:docs)`);
}

// BUILD_LOG entries must use the exact heading and field format.
if (existsSync("BUILD_LOG.md")) {
  const log = readFileSync("BUILD_LOG.md", "utf8");
  const days = [...log.matchAll(/^## Day (\d) — (\d{4}-\d{2}-\d{2})$/gm)];
  if (days.length === 0) errors.push("BUILD_LOG.md has no '## Day N — YYYY-MM-DD' entries");
  for (const field of ["Hours worked", "Shipped today", "Learned", "Stuck on", "Tomorrow"]) {
    const count = log.split(`**${field}:**`).length - 1;
    if (count < days.length) errors.push(`BUILD_LOG.md: '**${field}:**' missing in some entries`);
  }
  if (strict && days.length < 6) errors.push(`BUILD_LOG.md has ${days.length} of 6 day entries`);
}

// Prices go stale: fail once any catalog row was checked more than MAX_PRICE_AGE_DAYS ago.
for (const r of staleRows(MODELS, new Date())) {
  errors.push(
    `price for ${r.modelId} was checked ${r.checkedAt} (${r.days} days ago, limit ${MAX_PRICE_AGE_DAYS}). Re-check it on the provider's page, update src/data/pricing.ts and add a row to src/data/price-changes.ts.`,
  );
}

for (const w of warnings) console.warn(`warn: ${w}`);
for (const e of errors) console.error(`error: ${e}`);
if (errors.length > 0) process.exit(1);
console.log(`Docs OK (${DOCS.length} files${strict ? ", strict" : ""}).`);
