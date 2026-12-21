// Assignment 2 benchmark: loads /query-log from a `perf` build and replays the same
// user scenarios against "before" and "after" builds.
//
//   npm run build:perf                      (on the commit to measure)
//   node perf/bench.mjs --label baseline --dist dist-perf [--runs 5]
//
// Output: perf/out/<label>.json, <label>-trace.json (open in Chrome DevTools →
// Performance → Load profile), <label>-*.png screenshots.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const LABEL = arg("label", "run");
const DIST = arg("dist", "dist-perf");
const RUNS = Number(arg("runs", "5"));
const PORT = Number(arg("port", "4180"));
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = "perf/out";
mkdirSync(OUT, { recursive: true });

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null;
};
const round = (x, d = 1) => (x == null ? null : Math.round(x * 10 ** d) / 10 ** d);

// ---------- static server ----------
const server = spawn("npx", ["vite", "preview", "--outDir", DIST, "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"], {
  shell: true,
  stdio: "ignore",
});
const stopServer = () => {
  if (process.platform === "win32") spawn("taskkill", ["/pid", String(server.pid), "/T", "/F"], { stdio: "ignore" });
  else server.kill();
};
for (let i = 0; ; i++) {
  try {
    if ((await fetch(BASE)).ok) break;
  } catch {
    /* not up yet */
  }
  if (i > 100) throw new Error("preview server did not start");
  await new Promise((r) => setTimeout(r, 200));
}

// ---------- in-page helpers ----------
const INIT = () => {
  window.__lt = [];
  new PerformanceObserver((l) => window.__lt.push(...l.getEntries().map((e) => ({ s: e.startTime, d: e.duration })))).observe({
    type: "longtask",
    buffered: true,
  });
  window.__lcp = 0;
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) window.__lcp = e.startTime;
  }).observe({ type: "largest-contentful-paint", buffered: true });
  window.__evt = 0;
  for (const t of ["keydown", "beforeinput", "pointerdown", "change", "wheel", "mouseover"]) addEventListener(t, () => (window.__evt = performance.now()), true);
  // Time from the last input event to the next frame after it was handled (≈ INP of one interaction).
  window.__untilPaint = () =>
    new Promise((res) => requestAnimationFrame(() => setTimeout(() => res(performance.now() - window.__evt), 0)));
};

const browser = await chromium.launch({ args: ["--enable-precise-memory-info", "--js-flags=--expose-gc"] });

async function openPage() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ru-RU", colorScheme: "light" });
  await ctx.addInitScript(INIT);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Performance.enable");
  let jsBytes = 0;
  let jsFiles = 0;
  const reqs = new Map();
  cdp.on("Network.responseReceived", (e) => reqs.set(e.requestId, e.response.url));
  cdp.on("Network.loadingFinished", (e) => {
    const url = reqs.get(e.requestId) ?? "";
    if (/\.js(\?|$)/.test(url) && !url.includes("mockServiceWorker")) {
      jsBytes += e.encodedDataLength;
      jsFiles++;
    }
  });
  return { ctx, page, cdp, js: () => ({ jsBytes, jsFiles }) };
}

async function waitReady(page) {
  await page.waitForFunction(() => performance.getEntriesByName("querylog:ready").length > 0, null, { timeout: 30_000 });
  await page.locator('[role=row][aria-selected]').first().waitFor();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 300))));
}

async function heapMb(cdp) {
  await cdp.send("HeapProfiler.collectGarbage");
  const { metrics } = await cdp.send("Performance.getMetrics");
  return metrics.find((m) => m.name === "JSHeapUsedSize").value / 1048576;
}

/** Cold load of /query-log (no HTTP cache, no registered service worker). */
async function measureLoad() {
  const { ctx, page, cdp, js } = await openPage();
  // First visit registers the MSW worker and reloads data through it; we measure the second
  // navigation (worker installed, HTTP cache disabled) so that both builds start equally.
  await page.goto(BASE + "/settings");
  await page.waitForFunction(() => navigator.serviceWorker.controller != null, null, { timeout: 30_000 }).catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle");
  const before = js();
  await page.goto(BASE + "/query-log");
  await waitReady(page);
  const after = js();
  const m = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? null;
    const ready = performance.getEntriesByName("querylog:ready")[0].startTime;
    const tbt = window.__lt.filter((t) => t.s >= (fcp ?? 0) && t.s <= ready + 500).reduce((a, t) => a + Math.max(0, t.d - 50), 0);
    const longest = window.__lt.reduce((a, t) => Math.max(a, t.d), 0);
    return {
      domContentLoaded: nav.domContentLoadedEventEnd,
      fcp,
      lcp: window.__lcp,
      ready,
      tbt,
      longestTask: longest,
      domNodes: document.getElementsByTagName("*").length,
      rowsInDom: document.querySelectorAll("[role=row][aria-selected]").length,
      renders: { ...window.__GEO_PERF__.renders },
      commitMs: window.__GEO_PERF__.commits.reduce((a, c) => a + c.actualMs, 0),
    };
  });
  m.jsBytes = after.jsBytes - before.jsBytes;
  m.jsFiles = after.jsFiles - before.jsFiles;
  m.heapMb = await heapMb(cdp);
  await ctx.close();
  return m;
}

async function scenario(page, fn, name = "") {
  if (name) console.error(`[${LABEL}]   scenario ${name}`);
  await page.evaluate(() => window.__GEO_PERF__.reset());
  const latencies = await fn();
  await page.evaluate(() => new Promise((r) => setTimeout(r, 100)));
  const prof = await page.evaluate(() => ({
    renders: { ...window.__GEO_PERF__.renders },
    commits: window.__GEO_PERF__.commits.length,
    commitMs: window.__GEO_PERF__.commits.reduce((a, c) => a + c.actualMs, 0),
    maxCommitMs: window.__GEO_PERF__.commits.reduce((a, c) => Math.max(a, c.actualMs), 0),
  }));
  return { latencies, ...prof };
}

const scenarioNamed = (page, name, fn) => scenario(page, fn, name);
const paint = (page) => page.evaluate(() => window.__untilPaint());

async function measureInteractions() {
  const { ctx, page, cdp } = await openPage();
  await page.goto(BASE + "/settings");
  await page.waitForFunction(() => navigator.serviceWorker.controller != null, null, { timeout: 30_000 }).catch(() => {});
  await page.goto(BASE + "/query-log");
  await waitReady(page);
  const search = page.getByRole("textbox", { name: "Поиск" });
  const r = {};

  r.typeSearch = await scenarioNamed(page, "typeSearch", async () => {
    const out = [];
    await search.click();
    for (const ch of "кафе") {
      await page.keyboard.type(ch);
      out.push(await paint(page));
    }
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press("Backspace");
      out.push(await paint(page));
    }
    return out;
  });
  await page.waitForTimeout(500); // let deferred/debounced work settle between scenarios

  r.filter = await scenarioNamed(page, "filter", async () => {
    const out = [];
    for (const v of ["clarification", "query", "all"]) {
      await page.getByRole("combobox", { name: "Результат" }).selectOption(v);
      out.push(await paint(page));
    }
    return out;
  });

  r.sort = await scenarioNamed(page, "sort", async () => {
    const out = [];
    const btn = page.getByRole("button", { name: "Время, мс" });
    for (let i = 0; i < 2; i++) {
      await btn.click();
      out.push(await paint(page));
    }
    await page.getByRole("button", { name: "Время", exact: true }).click();
    out.push(await paint(page));
    return out;
  });

  r.selectRow = await scenarioNamed(page, "selectRow", async () => {
    const out = [];
    for (const i of [2, 5, 8, 3]) {
      await page.locator("[role=row][aria-selected]").nth(i).click();
      out.push(await paint(page));
    }
    return out;
  });
  await page.waitForTimeout(800);

  r.hover = await scenarioNamed(page, "hover", async () => {
    const box = await page.getByTestId("log-scroll").boundingBox();
    const out = [];
    for (let i = 0; i < 12; i++) {
      await page.mouse.move(box.x + 400, box.y + 20 + i * 40);
      out.push(await paint(page));
    }
    return out;
  });

  r.scroll = await scenarioNamed(page, "scroll", async () => {
    const box = await page.getByTestId("log-scroll").boundingBox();
    await page.mouse.move(box.x + 400, box.y + 200);
    await page.evaluate(() => {
      window.__frames = [];
      let last = performance.now();
      window.__raf = true;
      const loop = (t) => {
        window.__frames.push(t - last);
        last = t;
        if (window.__raf) requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    });
    for (let i = 0; i < 40; i++) {
      await page.mouse.wheel(0, 600);
      await page.waitForTimeout(16);
    }
    await page.waitForTimeout(300);
    return page.evaluate(() => {
      window.__raf = false;
      return window.__frames.slice(1);
    });
  });

  r.idle = await scenarioNamed(page, "idle", async () => {
    await page.mouse.move(5, 5);
    await page.waitForTimeout(5000);
    return [];
  });

  r.heapAfterMb = await heapMb(cdp);
  await ctx.close();
  return r;
}

function summarize(list) {
  // list: per-run scenario results → medians
  const keys = Object.keys(list[0]).filter((k) => typeof list[0][k] === "object");
  const out = {};
  for (const k of keys) {
    const runs = list.map((x) => x[k]);
    const lat = runs.map((x) => x.latencies);
    const flat = lat.flat();
    out[k] = {
      meanLatencyMs: round(median(lat.map((l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0)))),
      maxLatencyMs: round(median(lat.map((l) => (l.length ? Math.max(...l) : 0)))),
      p95AllMs: round(flat.length ? [...flat].sort((a, b) => a - b)[Math.floor(flat.length * 0.95)] : null),
      commits: median(runs.map((x) => x.commits)),
      commitMs: round(median(runs.map((x) => x.commitMs))),
      maxCommitMs: round(median(runs.map((x) => x.maxCommitMs))),
      logRowRenders: median(runs.map((x) => x.renders.LogRow ?? 0)),
      renders: runs[0].renders,
    };
    if (k === "scroll") {
      out[k].longFrames = median(lat.map((l) => l.filter((f) => f > 50).length));
      out[k].avgFps = round(median(lat.map((l) => 1000 / (l.reduce((a, b) => a + b, 0) / l.length))));
      out[k].worstFrameMs = round(median(lat.map((l) => Math.max(...l))));
    }
  }
  out.heapAfterMb = round(median(list.map((x) => x.heapAfterMb)));
  return out;
}

async function screenshotsAndTrace() {
  const { ctx, page } = await openPage();
  await page.goto(BASE + "/settings");
  await page.waitForFunction(() => navigator.serviceWorker.controller != null, null, { timeout: 30_000 }).catch(() => {});
  await browser.startTracing(page, { path: `${OUT}/${LABEL}-trace.json`, screenshots: true });
  await page.goto(BASE + "/query-log");
  await waitReady(page);
  await page.getByRole("textbox", { name: "Поиск" }).click();
  await page.keyboard.type("кафе", { delay: 60 });
  await page.waitForTimeout(600);
  await page.keyboard.press("Control+A");
  await page.keyboard.press("Backspace");
  await page.waitForTimeout(600);
  await browser.stopTracing();
  await page.evaluate(() => window.__GEO_PERF__.reset());
  await page.mouse.move(5, 5);
  await page.waitForTimeout(3200);
  await page.screenshot({ path: `${OUT}/${LABEL}-idle-3s.png` });
  await page.evaluate(() => window.__GEO_PERF__.reset());
  await page.locator("[role=row][aria-selected]").nth(2).click();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/${LABEL}-select-row.png` });
  await ctx.close();
}

try {
  const loads = [];
  for (let i = 0; i < RUNS; i++) {
    console.error(`[${LABEL}] load run ${i + 1}/${RUNS}`);
    loads.push(await measureLoad());
  }
  const inter = [];
  for (let i = 0; i < Math.max(3, Math.ceil(RUNS / 2)); i++) {
    console.error(`[${LABEL}] interaction run ${i + 1}`);
    inter.push(await measureInteractions());
  }
  console.error(`[${LABEL}] trace + screenshots`);
  await screenshotsAndTrace();
  const load = {};
  for (const k of Object.keys(loads[0])) if (typeof loads[0][k] === "number") load[k] = round(median(loads.map((l) => l[k])));
  load.renders = loads[0].renders;
  const result = { label: LABEL, date: new Date().toISOString(), runs: RUNS, load, interactions: summarize(inter) };
  writeFileSync(`${OUT}/${LABEL}.json`, JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
} finally {
  await browser.close();
  stopServer();
}
