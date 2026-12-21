// Builds the before/after table from perf/out/{baseline,optimized}{.json,-bundle.json,-lighthouse.json}.
//   node perf/compare.mjs  → perf/out/comparison.md (+ comparison.json)
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const read = (f) => (existsSync(`perf/out/${f}`) ? JSON.parse(readFileSync(`perf/out/${f}`, "utf8")) : null);
const B = read("baseline.json");
const O = read("optimized.json");
const BB = read("baseline-bundle.json");
const OB = read("optimized-bundle.json");
const BL = read("baseline-lighthouse.json");
const OL = read("optimized-lighthouse.json");

const rows = [];
/** better: "lower" | "higher" */
const add = (group, metric, before, after, unit = "", better = "lower", digits = 1) => {
  if (before == null || after == null) return;
  const change =
    better === "n/a" || before === 0 ? null : ((better === "lower" ? before - after : after - before) / Math.abs(before)) * 100;
  rows.push({ group, metric, before, after, unit, change, digits });
};

if (BB && OB) {
  add("Bundle", "Initial JS (gzip)", BB.totals.initialJsGzipKb, OB.totals.initialJsGzipKb, "KB");
  add("Bundle", "Initial JS (raw)", BB.totals.initialJsRawKb, OB.totals.initialJsRawKb, "KB");
  add("Bundle", "Initial JS chunks", BB.totals.initialJsChunks, OB.totals.initialJsChunks, "", "n/a", 0);
  add("Bundle", "Lazy JS (gzip)", BB.totals.lazyJsGzipKb, OB.totals.lazyJsGzipKb, "KB", "n/a");
}
if (BL && OL) {
  add("Lighthouse (desktop)", "Performance score", BL.score, OL.score, "", "higher", 0);
  add("Lighthouse (desktop)", "FCP", BL.fcp, OL.fcp, "ms", "lower", 0);
  add("Lighthouse (desktop)", "LCP", BL.lcp, OL.lcp, "ms", "lower", 0);
  add("Lighthouse (desktop)", "Total Blocking Time", BL.tbt, OL.tbt, "ms", "lower", 0);
  add("Lighthouse (desktop)", "Speed Index", BL.si, OL.si, "ms", "lower", 0);
  add("Lighthouse (desktop)", "DOM size (elements)", BL.dom, OL.dom, "", "lower", 0);
  add("Lighthouse (desktop)", "Main-thread work", BL.mainThread, OL.mainThread, "ms", "lower", 0);
}
if (B && O) {
  const l = (k) => [B.load[k], O.load[k]];
  add("Load /query-log (Playwright, median of 5)", "JS downloaded", l("jsBytes")[0] / 1024, l("jsBytes")[1] / 1024, "KB");
  add("Load /query-log (Playwright, median of 5)", "First Contentful Paint", ...l("fcp"), "ms");
  add("Load /query-log (Playwright, median of 5)", "Table ready (5,000 rows loaded)", ...l("ready"), "ms");
  add("Load /query-log (Playwright, median of 5)", "Total Blocking Time", ...l("tbt"), "ms");
  add("Load /query-log (Playwright, median of 5)", "Longest task", ...l("longestTask"), "ms");
  add("Load /query-log (Playwright, median of 5)", "React render time (Profiler)", ...l("commitMs"), "ms");
  add("Load /query-log (Playwright, median of 5)", "DOM elements", ...l("domNodes"), "", "lower", 0);
  add("Load /query-log (Playwright, median of 5)", "Rows in DOM", ...l("rowsInDom"), "", "lower", 0);
  add("Load /query-log (Playwright, median of 5)", "JS heap after GC", ...l("heapMb"), "MB");
  const i = (s, k) => [B.interactions[s][k], O.interactions[s][k]];
  const g = "Interactions (median of 3 sessions)";
  add(g, "Typing in search — mean input→paint", ...i("typeSearch", "meanLatencyMs"), "ms");
  add(g, "Typing in search — worst input→paint", ...i("typeSearch", "maxLatencyMs"), "ms");
  add(g, "Typing in search — React render time", ...i("typeSearch", "commitMs"), "ms");
  add(g, "Typing in search — row renders", ...i("typeSearch", "logRowRenders"), "", "lower", 0);
  add(g, "Filter change — mean input→paint", ...i("filter", "meanLatencyMs"), "ms");
  add(g, "Sort click — mean input→paint", ...i("sort", "meanLatencyMs"), "ms");
  add(g, "Row selection — mean input→paint", ...i("selectRow", "meanLatencyMs"), "ms");
  add(g, "Row selection — row renders", ...i("selectRow", "logRowRenders"), "", "lower", 0);
  add(g, "Hover over 12 rows — React render time", ...i("hover", "commitMs"), "ms");
  add(g, "Hover over 12 rows — row renders", ...i("hover", "logRowRenders"), "", "lower", 0);
  add(g, "Scrolling — average FPS", ...i("scroll", "avgFps"), "fps", "higher");
  add(g, "Scrolling — frames > 50 ms", ...i("scroll", "longFrames"), "", "lower", 0);
  add(g, "Scrolling — worst frame", ...i("scroll", "worstFrameMs"), "ms");
  add(g, "Idle 5 s — React commits", ...i("idle", "commits"), "", "lower", 0);
  add(g, "Idle 5 s — React render time", ...i("idle", "commitMs"), "ms");
  add(g, "Idle 5 s — row renders", ...i("idle", "logRowRenders"), "", "lower", 0);
  add(g, "JS heap after the session", B.interactions.heapAfterMb, O.interactions.heapAfterMb, "MB");
}

const fmt = (v, d) => (typeof v === "number" ? v.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: 0 }) : String(v));
const lines = ["# Assignment 2 — before / after", "", `Generated ${new Date().toISOString()} by perf/compare.mjs.`, ""];
let group = "";
for (const r of rows) {
  if (r.group !== group) {
    group = r.group;
    lines.push("", `## ${group}`, "", "| Metric | Before (a2-baseline) | After (a2-optimized) | Improvement |", "|---|--:|--:|--:|");
  }
  const u = r.unit ? ` ${r.unit}` : "";
  let ch = r.change == null || !Number.isFinite(r.change) ? "—" : `${r.change >= 0 ? "" : "−"}${Math.abs(r.change).toFixed(1)} %`;
  if (r.change != null && r.change > 100) ch = `+${r.change.toFixed(0)} % (×${(r.after / r.before).toFixed(1)})`;
  lines.push(`| ${r.metric} | ${fmt(r.before, r.digits)}${u} | ${fmt(r.after, r.digits)}${u} | ${ch} |`);
}
writeFileSync("perf/out/comparison.md", lines.join("\n") + "\n");
writeFileSync("perf/out/comparison.json", JSON.stringify(rows, null, 2));
console.log(lines.join("\n"));
