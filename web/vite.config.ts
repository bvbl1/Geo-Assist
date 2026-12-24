import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Data mode default: `npm run dev` → mock (no backend needed),
// `npm run dev:live` and production build (served by Go) → live,
// `npm run build:perf` (benchmark build, Assignment 2) → mock.
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      { find: "@", replacement: fileURLToPath(new URL("./src", import.meta.url)) },
      // `perf` build (Assignment 2 measurements): React profiling build so that
      // <Profiler onRender> reports commit times in an otherwise production bundle.
      ...(mode === "perf" ? [{ find: /^react-dom\/client$/, replacement: "react-dom/profiling" }] : []),
    ],
  },
  define: {
    __DEFAULT_DATA_MODE__: JSON.stringify(mode === "development" || mode === "perf" ? "mock" : "live"),
  },
  server: {
    host: "localhost",
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": { target: "http://127.0.0.1:8080", changeOrigin: false },
      "/health": "http://127.0.0.1:8080",
    },
  },
  build: {
    chunkSizeWarningLimit: 700,
    // No manual vendor chunks. The A1 config grouped recharts and leaflet by hand, but a
    // manual group also captures the modules its members import (@reduxjs/toolkit,
    // react-redux, immer, React internals…), which the app shell needs at start-up — so
    // both "vendor" chunks were pulled into the initial load (found with
    // perf/bundle-report.mjs, Assignment 2). Rolldown's automatic splitting keeps them in
    // lazy chunks next to the screens that import them.
  },
}));
