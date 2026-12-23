/**
 * Rewrites the "Every test" section of TESTS.md from Vitest's own JSON report, so the list of
 * test names can't drift from the suite. The hand-written summary above the marker is kept.
 * Run: npm run gen:tests-doc
 */
import { readFileSync, writeFileSync } from "node:fs";
import { relative, sep } from "node:path";

interface Assertion {
  ancestorTitles: string[];
  title: string;
}
interface Report {
  numTotalTests: number;
  testResults: { name: string; assertionResults: Assertion[] }[];
}

const MARKER = "<!-- Generated below by `npm run gen:tests-doc`. Do not edit by hand. -->";
const report = JSON.parse(readFileSync(".vitest/report.json", "utf8")) as Report;
const cell = (s: string) => s.replaceAll("|", "\\|");

const rows: string[] = [];
for (const file of [...report.testResults].sort((a, b) => a.name.localeCompare(b.name))) {
  const path = relative(process.cwd(), file.name).split(sep).join("/");
  for (const t of file.assertionResults) {
    const name = t.title.replaceAll('"', '\\"');
    const run = `\`npx vitest run ${path} -t "${name}"\``;
    const covers = t.ancestorTitles.join(" › ");
    rows.push(`| \`${path}\` | ${cell(t.title)} | ${cell(covers)} | ${run} |`);
  }
}

const doc = readFileSync("TESTS.md", "utf8");
const head = doc.includes(MARKER) ? doc.slice(0, doc.indexOf(MARKER)) : `${doc.trimEnd()}\n\n`;
const section = [
  MARKER,
  "",
  "## Every test",
  "",
  `${report.numTotalTests} tests. Run them all with \`npm test\`, or one with the command in its row.`,
  "",
  "| File | Test | Covers | Run just this one |",
  "| --- | --- | --- | --- |",
  ...rows,
  "",
].join("\n");
writeFileSync("TESTS.md", head + section);
console.log(`TESTS.md: ${rows.length} tests listed`);
