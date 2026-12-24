// Lighthouse (desktop preset, performance category) for /query-log.
//   node perf/lighthouse.mjs --label baseline --dist dist-baseline [--runs 3]
// Saves the median run as perf/out/<label>-lighthouse.html and a summary JSON.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import lighthouse from "lighthouse";
import desktopConfig from "lighthouse/core/config/desktop-config.js";
import * as chromeLauncher from "chrome-launcher";
import { chromium } from "@playwright/test";

const arg = (n, f) => {
  const i = process.argv.indexOf(`--${n}`);
  return i > 0 ? process.argv[i + 1] : f;
};
const LABEL = arg("label", "run");
const DIST = arg("dist", "dist-perf");
const RUNS = Number(arg("runs", "3"));
const PORT = Number(arg("port", "4195"));
const URL_ = `http://127.0.0.1:${PORT}/query-log`;
mkdirSync("perf/out", { recursive: true });

const server = spawn("npx", ["vite", "preview", "--outDir", DIST, "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"], { shell: true, stdio: "ignore" });
for (let i = 0; ; i++) {
  try {
    if ((await fetch(`http://127.0.0.1:${PORT}/`)).ok) break;
  } catch {
    /* starting */
  }
  if (i > 300) throw new Error("preview server did not start");
  await new Promise((r) => setTimeout(r, 200));
}

const chrome = await chromeLauncher.launch({ chromePath: chromium.executablePath(), chromeFlags: ["--headless=new", "--no-first-run"] });
const runs = [];
try {
  for (let i = 0; i < RUNS; i++) {
    const res = await lighthouse(URL_, { port: chrome.port, output: "html", onlyCategories: ["performance"], logLevel: "error" }, desktopConfig);
    const a = res.lhr.audits;
    const num = (...ids) => ids.map((id) => a[id]?.numericValue).find((v) => typeof v === "number") ?? null;
    runs.push({
      html: res.report,
      runtimeError: res.lhr.runtimeError?.code ?? null,
      warnings: res.lhr.runWarnings ?? [],
      score: Math.round(res.lhr.categories.performance.score * 100),
      fcp: a["first-contentful-paint"].numericValue,
      lcp: a["largest-contentful-paint"].numericValue,
      tbt: a["total-blocking-time"].numericValue,
      si: a["speed-index"].numericValue,
      cls: a["cumulative-layout-shift"].numericValue,
      dom: num("dom-size", "dom-size-insight"),
      mainThread: num("mainthread-work-breakdown"),
      bootup: num("bootup-time"),
      unusedJsKb: (a["unused-javascript"]?.details?.overallSavingsBytes ?? 0) / 1024,
    });
    console.error(`[${LABEL}] lighthouse run ${i + 1}: score ${runs.at(-1).score}`, res.lhr.runtimeError?.code ?? "", (res.lhr.runWarnings ?? []).join(" | ").slice(0, 300));
  }
} finally {
  await chrome.kill();
  if (process.platform === "win32") spawn("taskkill", ["/pid", String(server.pid), "/T", "/F"], { stdio: "ignore" });
  else server.kill();
}
// Runs that crashed (runtimeError, score 0) are reported but excluded from the median.
const valid = runs.filter((r) => !r.runtimeError);
const pool = valid.length ? valid : runs;
const med = [...pool].sort((x, y) => x.score - y.score)[Math.floor(pool.length / 2)];
writeFileSync(`perf/out/${LABEL}-lighthouse.html`, med.html);
const { html: _html, ...summary } = med;
summary.allScores = runs.map((r) => r.score);
summary.failedRuns = runs.filter((r) => r.runtimeError).map((r) => r.runtimeError);
writeFileSync(`perf/out/${LABEL}-lighthouse.json`, JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
