/**
 * Walks the real site in Chromium: the main flows, four widths, keyboard, reduced motion and no
 * WebGL. Needs Playwright (`npx playwright install chromium`) and a running production build:
 *
 *   npm run build && npm start &
 *   BASE=http://localhost:3000 node scripts/check-browser.mjs [screenshot folder]
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE ?? "http://localhost:3000";
const SHOTS = process.argv[2];
const PAGES = ["/", "/optimize", "/models", "/methodology", "/privacy", "/r/demo"];

const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail: String(detail) });

const browser = await chromium.launch();
async function flow(name, options, run) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
    ...options,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    await run(page, context);
  } catch (e) {
    check(name, false, e.message.split("\n")[0]);
  }
  check(`${name}: no console errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}
const heading = (page) => page.locator("main h2").first().innerText();
async function download(page, button) {
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: button }).click(),
  ]);
  return readFileSync(await file.path(), "utf8");
}

const flows = [
  flow("sample plan", {}, async (page) => {
    await page.goto(`${BASE}/`);
    await page.getByRole("link", { name: "See an example plan" }).click();
    await page.getByRole("heading", { name: /^Pay / }).waitFor();
    check(
      "sample opens a plan",
      (await heading(page)) === "Pay $698 instead of $1,058",
      await heading(page),
    );
    await page.getByRole("button", { name: /Same provider/ }).click();
    check(
      "scenario changes the total",
      (await heading(page)) === "Pay $401 instead of $1,058",
      await heading(page),
    );
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/plan.jpg`, quality: 82, type: "jpeg" });
    const csv = await download(page, "CSV");
    check("CSV has both workloads", /Support bot/.test(csv) && /Nightly ticket tagging/.test(csv));
    const json = JSON.parse(await download(page, "JSON"));
    check("JSON parses", typeof json === "object");
    const yaml = await download(page, "LiteLLM config");
    check("LiteLLM config holds no key", /os\.environ/.test(yaml) && !/sk-/.test(yaml));
    await page.reload();
    await page.getByRole("heading", { name: /^Pay / }).waitFor();
    check(
      "plan survives a reload",
      (await heading(page)) === "Pay $401 instead of $1,058",
      await heading(page),
    );
  }),

  flow("manual entry", {}, async (page) => {
    await page.goto(`${BASE}/optimize`);
    await page.getByRole("button", { name: /^Enter it/ }).click();
    await page.getByLabel("Requests per month").fill("100000");
    await page.getByLabel("Avg input tokens").fill("2000");
    await page.getByLabel("Avg output tokens").fill("500");
    await page.getByRole("button", { name: "Compare scenarios" }).click();
    await page.getByRole("heading", { name: /^(Pay|Stay)/ }).waitFor();
    check("typed workload reaches a plan", true);
    const mine = await heading(page);
    await page.goto(`${BASE}/optimize?start=sample`);
    await page.getByRole("button", { name: "Go back to it" }).click();
    await page.getByRole("heading", { name: mine }).waitFor();
    check("the sample never replaces a saved workload", true);
  }),

  flow("import", {}, async (page) => {
    const sent = [];
    page.on("request", (r) => r.method() !== "GET" && sent.push(r.url()));
    for (const file of ["langfuse-sample.csv", "helicone-sample.jsonl", "generic-sample.csv"]) {
      await page.goto(`${BASE}/optimize`);
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await page.getByRole("button", { name: /^Import usage/ }).click();
      await page.locator("input[type=file]").setInputFiles(`public/samples/${file}`);
      await page.getByRole("table").waitFor();
      if (SHOTS && file.startsWith("lang"))
        await page.screenshot({ path: `${SHOTS}/import.jpg`, quality: 82, type: "jpeg" });
      await page.getByRole("button", { name: /^Use / }).click();
      const n = await page.getByLabel("Requests per month").count();
      check(`${file} becomes 3 workloads`, n === 3, n);
      await page.getByRole("button", { name: "Compare scenarios" }).click();
      await page.getByRole("heading", { name: /^(Pay|Stay)/ }).waitFor();
    }
    await page.goto(`${BASE}/optimize`);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.getByRole("button", { name: /^Import usage/ }).click();
    await page.locator("input[type=file]").setInputFiles({
      name: "bad.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("a,b\n1,2\n"),
    });
    await page.getByRole("alert").filter({ hasText: /\S/ }).first().waitFor();
    check("a bad file is explained", true);
    check("nothing is uploaded", sent.length === 0, sent.join(" "));
  }),

  flow("labs", {}, async (page) => {
    await page.goto(`${BASE}/optimize?start=sample`);
    await page.getByRole("heading", { name: /^Pay / }).waitFor();
    await page.getByRole("link", { name: "Shorter prompts" }).click();
    await page.getByRole("button", { name: "Try a sample" }).click();
    await page.getByLabel("What changed, line by line").waitFor();
    if (SHOTS)
      await page.screenshot({ path: `${SHOTS}/compression.jpg`, quality: 82, type: "jpeg" });
    check("compression shows a diff", true);
    await page.getByRole("link", { name: "Response cache" }).click();
    await page.locator("#cache-text").fill("Where is my order?\nwhere is my order?\nHow do I pay?");
    check("cache counts the repeat", /1 of 3|33%/.test(await page.locator("main").innerText()));
    const t = page.getByRole("button", { name: /^Threshold 0.6/ }).first();
    await t.click();
    check("threshold can be picked", (await t.getAttribute("aria-pressed")) === "true");
    if (SHOTS) {
      await page.evaluate(() => scrollTo(0, 1010));
      await page.screenshot({ path: `${SHOTS}/cache.jpg`, quality: 82, type: "jpeg" });
    }
    await page.getByRole("link", { name: "Own GPU" }).click();
    check("GPU tab opens", /GPU/.test(await heading(page)), await heading(page));
  }),

  flow("models", {}, async (page) => {
    await page.goto(`${BASE}/models`);
    await page.getByRole("table").first().waitFor();
    await page.getByPlaceholder("Search models or providers").fill("haiku");
    const rows = await page.locator("tbody tr").count();
    check("search narrows the list", rows > 0 && rows < 6, rows);
    await page.getByPlaceholder("Search models or providers").fill("");
    const boxes = page.locator("tbody input[type=checkbox]");
    for (let i = 0; i < 4; i++) await boxes.nth(i).check();
    check("compare stops at four", await boxes.nth(5).isDisabled());
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/models.jpg`, quality: 82, type: "jpeg" });
  }),

  flow("keyboard", {}, async (page) => {
    await page.goto(`${BASE}/`);
    await page.keyboard.press("Tab");
    const first = await page.evaluate(() => document.activeElement.textContent);
    check("skip link comes first", first === "Skip to content", first);
    const button = page.getByRole("button", { name: "Same provider" });
    await button.focus();
    await page.keyboard.press("Enter");
    check(
      "scenario works from the keyboard",
      (await button.getAttribute("aria-pressed")) === "true",
    );
    check(
      "number is announced as text",
      /\$401 a month/.test(await page.locator("section [aria-live]").first().innerText()),
    );
    await page.goto(`${BASE}/optimize?start=sample`);
    const sw = page.getByRole("switch").first();
    await sw.focus();
    const before = await sw.getAttribute("aria-checked");
    await page.keyboard.press("Space");
    check("switch works from the keyboard", (await sw.getAttribute("aria-checked")) !== before);
  }),

  flow("reduced motion", {}, async (page) => {
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    const three = await page.evaluate(() =>
      performance.getEntriesByType("resource").some((r) => /blossoms|tree\.webp/.test(r.name)),
    );
    check("reduced motion loads no scene", !three);
    check(
      "the still is shown",
      await page.locator("picture img").evaluate((i) => i.naturalWidth > 0),
    );
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/landing.jpg`, quality: 84, type: "jpeg" });
  }),

  flow("no WebGL", { reducedMotion: "no-preference" }, async (page) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    check("without WebGL the still stays", (await page.locator("canvas.opacity-0").count()) === 1);
    check(
      "and no pause button",
      (await page.getByRole("button", { name: /animation/ }).count()) === 0,
    );
  }),

  ...[360, 390, 768, 1440].map((width) =>
    flow(`${width}px`, { viewport: { width, height: 844 } }, async (page) => {
      const wide = [];
      for (const path of [
        ...PAGES,
        "/optimize?start=sample",
        "/optimize#compress",
        "/optimize#cache",
        "/optimize#gpu",
      ]) {
        await page.goto(`${BASE}${path}`);
        await page.waitForTimeout(400);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (over > 0) wide.push(`${path} by ${over}`);
      }
      check(`${width}px: nothing scrolls sideways`, wide.length === 0, wide.join(", "));
    }),
  ),
];
await Promise.all(flows);
await browser.close();

for (const r of results.sort((a, b) => a.name.localeCompare(b.name)))
  console.log(`${r.ok ? "ok  " : "FAIL"} ${r.name}${r.ok || !r.detail ? "" : ` (${r.detail})`}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed} of ${results.length} passed`);
process.exit(failed ? 1 : 0);
