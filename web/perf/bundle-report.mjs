// Bundle analysis for Assignment 2.
//   node perf/bundle-report.mjs --dist dist-perf --label baseline
// Walks the static import graph from index.html's entry script: everything reachable
// through static `import … from` is downloaded before the app can start ("initial JS");
// chunks reachable only through `import()` are lazy. Sizes: raw, gzip, brotli.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";

const arg = (n, f) => {
  const i = process.argv.indexOf(`--${n}`);
  return i > 0 ? process.argv[i + 1] : f;
};
const DIST = arg("dist", "dist-perf");
const LABEL = arg("label", "bundle");
const assets = join(DIST, "assets");

const html = readFileSync(join(DIST, "index.html"), "utf8");
const entry = /<script type="module"[^>]*src="\/assets\/([^"]+)"/.exec(html)[1];
const css = [...html.matchAll(/<link rel="stylesheet"[^>]*href="\/assets\/([^"]+)"/g)].map((m) => m[1]);

const size = (file) => {
  const buf = readFileSync(join(assets, file));
  return { raw: buf.length, gzip: gzipSync(buf, { level: 9 }).length, brotli: brotliCompressSync(buf).length };
};
const staticImports = (file) => {
  const code = readFileSync(join(assets, file), "utf8");
  const out = new Set();
  for (const m of code.matchAll(/(?:^|[;\s}])(?:import|export)\s*(?:[\w*{}\s,$]+?from\s*)?["']\.\/([^"']+\.js)["']/g)) out.add(m[1]);
  return [...out];
};

const initial = new Set();
const walk = (f) => {
  if (initial.has(f)) return;
  initial.add(f);
  staticImports(f).forEach(walk);
};
walk(entry);

const chunks = readdirSync(assets)
  .filter((f) => f.endsWith(".js") || f.endsWith(".css"))
  .map((file) => ({ file, initial: initial.has(file) || css.includes(file), ...size(file) }))
  .sort((a, b) => b.raw - a.raw);

const sum = (list, k) => list.reduce((a, c) => a + c[k], 0);
const js = chunks.filter((c) => c.file.endsWith(".js"));
const init = js.filter((c) => c.initial);
const report = {
  label: LABEL,
  entry,
  totals: {
    jsChunks: js.length,
    jsRawKb: sum(js, "raw") / 1024,
    initialJsChunks: init.length,
    initialJsRawKb: sum(init, "raw") / 1024,
    initialJsGzipKb: sum(init, "gzip") / 1024,
    initialJsBrotliKb: sum(init, "brotli") / 1024,
    lazyJsGzipKb: (sum(js, "gzip") - sum(init, "gzip")) / 1024,
  },
  chunks,
};
mkdirSync("perf/out", { recursive: true });
writeFileSync(`perf/out/${LABEL}-bundle.json`, JSON.stringify(report, null, 2));

const kb = (b) => (b / 1024).toFixed(1);
const lines = [
  `# Bundle report — ${LABEL}`,
  "",
  `Initial JS: **${init.length} chunks, ${kb(sum(init, "raw"))} KB raw / ${kb(sum(init, "gzip"))} KB gzip**; all JS: ${js.length} chunks, ${kb(sum(js, "raw"))} KB raw.`,
  "",
  "| Chunk | Loaded | Raw, KB | Gzip, KB | Brotli, KB |",
  "|---|---|--:|--:|--:|",
  ...chunks.map((c) => `| ${c.file} | ${c.initial ? "initial" : "lazy"} | ${kb(c.raw)} | ${kb(c.gzip)} | ${kb(c.brotli)} |`),
];
writeFileSync(`perf/out/${LABEL}-bundle.md`, lines.join("\n") + "\n");
console.log(lines.slice(0, 3).join("\n"));
