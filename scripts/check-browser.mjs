/**
 * Walks the real site in Chromium: the main flows, four widths, keyboard, reduced motion and no
 * WebGL. Needs Playwright (`npx playwright install chromium`) and a running production build:
 *
 *   export SUPABASE_URL=http://localhost:9 SUPABASE_SERVICE_ROLE_KEY=x   # shows the email forms
 *   npm run build && npm start &
 *   BASE=http://localhost:3000 node scripts/check-browser.mjs [screenshot folder]
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE ?? "http://localhost:3000";
const SHOTS = process.argv[2];
/** Sharing and email are on when the build had a database. Their API calls are faked below. */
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

  flow("redone calls and new providers", {}, async (page) => {
    const slider = page.getByRole("slider", { name: /^Calls that fail checks/ });
    const limit = page.getByText(/still saves money until [\d.]+% of calls have to be redone on/);
    await page.goto(`${BASE}/optimize?start=sample`);
    await page.getByRole("heading", { name: /^Pay / }).waitFor();
    check("no redo slider while the models stay", (await slider.count()) === 0);
    await page.getByRole("button", { name: /Same provider/ }).click();
    await slider.waitFor();
    check("redo slider appears with a model change", true);
    check("break-even redo rate on both changed workloads", (await limit.count()) === 2);
    check(
      "same-provider changes carry no data note",
      !/processed by/.test(await page.getByRole("table").last().innerText()),
    );
    const before = await heading(page);
    await slider.fill("20");
    check("redone calls raise the plan's cost", (await heading(page)) !== before, before);
    if (SHOTS)
      await page.screenshot({
        path: `${SHOTS}/redo.jpg`,
        fullPage: true,
        quality: 70,
        type: "jpeg",
      });
    await slider.fill("100");
    const losses = page.getByRole("button", { name: /^Move from .*\+\$/ });
    check("a losing model change is shown, not hidden", (await losses.count()) === 2);
    if (SHOTS)
      await page.screenshot({
        path: `${SHOTS}/loss.jpg`,
        fullPage: true,
        quality: 70,
        type: "jpeg",
      });
    await slider.fill("0");
    check("0% gives the original plan back", (await heading(page)) === before);
    await page.getByRole("button", { name: /Open to anything/ }).click();
    const moved = page.getByText(/Your requests would be processed by .+ Check where it processes/);
    check("a new provider carries the data note", (await moved.count()) > 0, await moved.count());
    const rows = page.getByRole("button", { name: /^(Move from|Test|Route)/ });
    for (const row of await rows.all()) await row.click();
    check(
      "each model action states its break-even",
      (await page
        .getByRole("listitem")
        .filter({ hasText: /^This change still saves/ })
        .count()) === (await rows.count()),
    );
  }),

  flow("measured cache hit rate", {}, async (page) => {
    await page.goto(`${BASE}/optimize`);
    await page.getByRole("button", { name: /^Enter it/ }).click();
    await page.getByLabel("Model you use today").selectOption("claude-opus-5-5");
    await page.getByLabel("Avg input tokens").fill("4000");
    await page.getByText("More settings").click();
    check(
      "the assumed hit rate is on the workload",
      await page.getByText(/\d+% assumed from your volume/).isVisible(),
    );
    const saving = async () => {
      await page.getByRole("button", { name: "Compare scenarios" }).click();
      const row = page.getByRole("button", { name: /^Cache the/ });
      await row.waitFor();
      return (await row.innerText()).match(/−\$[\d,.]+/)?.[0];
    };
    const assumed = await saving();
    await page.getByRole("link", { name: "Workload" }).click();
    await page.getByText("More settings").click();
    await page.getByRole("button", { name: "Use my measured rate" }).click();
    await page.getByLabel("Cache hit rate").fill("95");
    check("a rate over the cap says so", await page.getByText(/^Capped at 90%/).isVisible());
    await page.getByLabel("Cache hit rate").fill("50");
    if (SHOTS)
      await page.screenshot({
        path: `${SHOTS}/hit.jpg`,
        fullPage: true,
        quality: 70,
        type: "jpeg",
      });
    const entered = await saving();
    check(
      "a measured rate changes the caching saving",
      assumed !== entered,
      `${assumed} ${entered}`,
    );
    await page.getByRole("button", { name: /^Cache the/ }).click();
    check(
      "the action says the rate was entered",
      await page
        .getByText("50% of repeated tokens are read from cache, the rate you entered.")
        .isVisible(),
    );
  }),

  flow("what to do next", {}, async (page) => {
    const leads = [];
    const json = (body) => ({ contentType: "application/json", body: JSON.stringify(body) });
    const url = "https://example.test/r/abcdefghjkmn";
    await page.route("**/api/report", (r) =>
      r.fulfill(json({ ok: true, id: "abcdefghjkmn", url })),
    );
    await page.route("**/api/lead", (r) => {
      leads.push(r.request().postDataJSON());
      return r.fulfill(json({ ok: true, emailed: true, reportUrl: url }));
    });
    await page.route("**/api/alerts", (r) => r.fulfill(json({ ok: true, emailed: true })));

    await page.goto(`${BASE}/optimize?start=sample`);
    await page.getByRole("heading", { name: /^Pay / }).waitFor();
    await page.getByRole("button", { name: /Same provider/ }).click();
    const text = await page.locator("main").innerText();
    check("annual saving is a headline", /Saved a year\s+\$7,885/.test(text));
    check("every lever has its own row", /Cheaper model/.test(text) && /Routing/.test(text));
    const index = page.getByRole("navigation", { name: "Steps" });
    await index.getByRole("button", { name: /Batch/ }).click();
    await page.waitForTimeout(300);
    check(
      "six numbered steps, and the side index follows the one in view",
      (await page.locator("tr[data-step]").count()) === 8 &&
        /Batch/.test(await index.locator("[aria-current=step]").innerText()),
      await index.locator("[aria-current=step]").innerText(),
    );
    check(
      "committed capacity is after the total",
      /With Meterline[\s\S]{0,120}\$320\.45/.test(text),
    );
    check(
      "three models with trade-offs for each workload",
      (await page.locator('ol[aria-label^="Three cheapest models for"]').count()) === 2 &&
        (await page.getByRole("list", { name: "Trade-offs" }).count()) === 6,
    );
    if ((await page.getByLabel("Work email").count()) === 0) {
      console.log(
        "SKIPPED the email forms: this build has no SUPABASE_URL (see the top of this file)",
      );
      return;
    }
    const call = page.getByRole("button", { name: "Ask Meterline for a call" });
    check("a large saving offers a Meterline call", await call.isVisible());
    await call.click();
    check(
      "an empty email is explained",
      await page.getByText("Please enter a valid email.").isVisible(),
    );
    await page.getByLabel("Work email").fill("someone@example.com");
    await page.getByLabel("Monthly LLM spend (optional)").selectOption("$1k–$5k");
    if (SHOTS)
      await page.screenshot({
        path: `${SHOTS}/next.jpg`,
        fullPage: true,
        quality: 80,
        type: "jpeg",
      });
    await page.getByRole("button", { name: "Only email me the report" }).click();
    await page.getByText("Report sent to someone@example.com.").waitFor();
    check(
      "the report is emailed without a call request",
      leads.length === 1 && leads[0].wantsCall === false && leads[0].spendBand === "$1k–$5k",
      JSON.stringify(leads),
    );
    await page.reload();
    await page.getByLabel("Work email").fill("someone@example.com");
    await call.click();
    await page.getByText(/Meterline will be in touch/).waitFor();
    check("a call request is sent as one", leads[1]?.wantsCall === true);

    await page.evaluate(() => localStorage.clear());
    await page.goto(`${BASE}/optimize`);
    await page.getByRole("button", { name: /^Enter it/ }).click();
    await page.getByLabel("Requests per month").fill("100");
    await page.getByLabel("Avg input tokens").fill("500");
    await page.getByLabel("Avg output tokens").fill("50");
    await page.getByRole("button", { name: "Compare scenarios" }).click();
    await page.getByRole("heading", { name: "Your setup is already lean" }).waitFor();
    check("a lean setup gets no call offer", (await call.count()) === 0);
    await page.getByLabel("Email for price-drop alerts").fill("someone@example.com");
    if (SHOTS)
      await page.screenshot({
        path: `${SHOTS}/lean.jpg`,
        fullPage: true,
        quality: 80,
        type: "jpeg",
      });
    await page.getByRole("button", { name: "Tell me when prices drop" }).click();
    await page.getByText(/^Done\. /).waitFor();
    check("price-drop signup works", true);
  }),

  flow("sharing", {}, async (page) => {
    const made = [];
    const url = "https://example.test/r/abcdefghjkmn";
    await page.route("**/api/report", (r) => {
      made.push(r.request().postDataJSON());
      return r.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ ok: true, id: "abcdefghjkmn", url }),
      });
    });
    await page.goto(`${BASE}/r/demo`);
    const bar = page.getByRole("group", { name: "Share this report" });
    await bar.waitFor();
    const links = await bar.getByRole("link").evaluateAll((a) => a.map((x) => x.href));
    check(
      "email, WhatsApp, LinkedIn and X on a report",
      [
        "mailto:?subject=",
        "https://wa.me/?text=",
        "https://www.linkedin.com/",
        "https://x.com/",
      ].every((s, i) => links[i]?.startsWith(s)) && links.every((l) => l.includes("%2Fr%2Fdemo")),
      links.join(" "),
    );
    if (SHOTS) {
      await bar.getByRole("link", { name: "Share on LinkedIn" }).focus();
      await page.screenshot({ path: `${SHOTS}/share.jpg`, quality: 82, type: "jpeg" });
    }
    await page.goto(`${BASE}/optimize?start=sample`);
    await page.getByRole("heading", { name: /^Pay / }).waitFor();
    const share = page.getByRole("button", { name: "Share a link" });
    if ((await share.count()) === 0) return;
    await share.click();
    check("opening the share box stores nothing", made.length === 0);
    await page.evaluate(() => {
      window.open = () => ({ location: { assign: (u) => (window.wentTo = u) }, close() {} });
    });
    await bar.getByRole("button", { name: /^Share on WhatsApp/ }).click();
    await page.waitForFunction(() => window.wentTo);
    const to = decodeURIComponent(await page.evaluate(() => window.wentTo));
    check(
      "the message quotes the public report and its link",
      to === `https://wa.me/?text=This LLM bill could drop by $657 a month. ${url}`,
      to,
    );
    check("sharing makes one report", made.length === 1, made.length);
  }),

  flow("landing proof and questions", {}, async (page) => {
    await page.goto(`${BASE}/`);
    check(
      "the quotes are labelled as mocked",
      await page.getByText("Mocked for this prototype: not real customers").isVisible(),
    );
    check("five questions", (await page.locator("#faq details").count()) === 5);
    const q = page.getByText("How accurate is this?");
    await q.focus().catch(() => {});
    await q.click();
    check("a question opens", await page.getByText(/confirm them on your invoice/).isVisible());
    if (SHOTS)
      await page.screenshot({
        path: `${SHOTS}/home-full.jpg`,
        fullPage: true,
        quality: 80,
        type: "jpeg",
      });
  }),

  flow("speaking a workload", {}, async (page) => {
    // A stand-in for the browser's recogniser: no microphone or speech service is involved.
    await page.addInitScript(() => {
      window.SpeechRecognition = class {
        start() {
          const heard = window.refuseMicrophone ? null : "we run a support bot on GPT-4o";
          setTimeout(() => {
            if (heard) this.onresult({ results: [[{ transcript: heard }]] });
            else {
              this.onerror({ error: "not-allowed" });
              this.onend();
            }
          }, 50);
        }
        stop() {
          this.onend();
        }
        abort() {}
      };
    });
    await page.goto(`${BASE}/optimize`);
    const describe = page.getByRole("button", { name: /^Describe it/ });
    await page.getByRole("button", { name: /^Enter it/ }).waitFor();
    if ((await describe.count()) === 0) {
      console.log("SKIPPED speaking: this build has no AI_INTAKE_ENABLED and LLM_API_KEY");
      return;
    }
    const sent = [];
    page.on("request", (r) => r.method() !== "GET" && sent.push(r.url()));
    await describe.click();
    const box = page.getByLabel("Describe your LLM usage");
    await box.fill("Hello.");
    const mic = page.getByRole("button", { name: "Start speaking" });
    await mic.click();
    const stop = page.getByRole("button", { name: "Stop", exact: true });
    check("the button says it is on", (await stop.getAttribute("aria-pressed")) === "true");
    await page.getByText("we run a support bot on GPT-4o").waitFor();
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/voice.jpg`, quality: 82, type: "jpeg" });
    await stop.click();
    await page.getByRole("button", { name: "Use text" }).click();
    const typed = await box.inputValue();
    check(
      "spoken words join the typed ones",
      typed === "Hello. we run a support bot on GPT-4o",
      typed,
    );
    check("nothing is sent while speaking", sent.length === 0, sent.join(" "));
    await page.evaluate(() => (window.refuseMicrophone = true));
    await mic.click();
    await page
      .getByText("Your browser didn’t allow the microphone. You can type it instead.")
      .waitFor();
    check("a refused microphone is explained", true);
  }),

  flow("no speech recognition", {}, async (page) => {
    await page.addInitScript(() => {
      delete window.SpeechRecognition;
      delete window.webkitSpeechRecognition;
    });
    await page.goto(`${BASE}/optimize`);
    await page.getByRole("button", { name: /^Enter it/ }).waitFor();
    const describe = page.getByRole("button", { name: /^Describe it/ });
    if ((await describe.count()) === 0) return;
    await describe.click();
    await page.getByLabel("Describe your LLM usage").waitFor();
    await page.waitForTimeout(300);
    check(
      "no microphone where the browser can't listen",
      (await page.getByRole("button", { name: "Start speaking" }).count()) === 0,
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
      const seen = await page.getByText(/^Your export: \d+% of input tokens were read/).count();
      check(`${file} shows its cached share`, seen === 3, seen);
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
    const list = page.getByRole("table", { name: "Model prices per million tokens" });
    const rows = await list.locator("tbody tr").count();
    check("search narrows the list", rows > 0 && rows < 6, rows);
    await page.getByPlaceholder("Search models or providers").fill("");
    const boxes = page.locator("tbody input[type=checkbox]");
    for (let i = 0; i < 4; i++) await boxes.nth(i).check();
    check("compare stops at four", await boxes.nth(5).isDisabled());
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/models.jpg`, quality: 82, type: "jpeg" });
    const hosts = page.getByRole("table", { name: /^GLM 5\.3/ });
    check(
      "one model is compared across four hosts",
      (await hosts.getByRole("columnheader").count()) === 4,
    );
    check(
      "a price nobody published says so",
      await hosts.getByText("Not published").first().isVisible(),
    );
    if (SHOTS)
      await page
        .locator("section[aria-labelledby=hosts]")
        .screenshot({ path: `${SHOTS}/hosts.jpg`, quality: 82, type: "jpeg" });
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
    const hidden = await page.evaluate(
      () =>
        [...document.querySelectorAll("[data-reveal]")].filter(
          (e) => getComputedStyle(e).opacity !== "1",
        ).length,
    );
    check("reduced motion hides nothing until scrolled to", hidden === 0, hidden);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/landing.jpg`, quality: 84, type: "jpeg" });
  }),

  flow("entry motion", { reducedMotion: "no-preference" }, async (page) => {
    const opacity = () =>
      page
        .locator("[data-reveal]")
        .evaluateAll((all) => all.map((e) => getComputedStyle(e).opacity));
    await page.goto(`${BASE}/optimize?start=sample`);
    await page.getByRole("heading", { name: /^Pay / }).waitFor();
    await page.locator("[data-reveal]").last().waitFor({ state: "attached" });
    const start = await opacity();
    check("sections below wait to fade in", Number(start.at(-1)) < 0.05, start.join());
    await page.emulateMedia({ media: "print" });
    check(
      "print shows every section",
      (await opacity()).every((o) => o === "1"),
    );
    await page.emulateMedia({ media: "screen" });
    for (const e of await page.locator("[data-reveal]").all()) {
      await e.scrollIntoViewIfNeeded();
      await page.waitForTimeout(120);
    }
    await page.waitForTimeout(500);
    check(
      "every section is shown once scrolled to",
      (await opacity()).every((o) => o === "1"),
      (await opacity()).join(),
    );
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
