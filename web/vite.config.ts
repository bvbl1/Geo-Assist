import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Data mode default: `npm run dev` → mock (no backend needed),
// `npm run dev:live` and production build (served by Go) → live.
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  define: {
    __DEFAULT_DATA_MODE__: JSON.stringify(mode === "development" ? "mock" : "live"),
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
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/recharts") || id.includes("node_modules/d3-"))
            return "vendor-charts";
          if (id.includes("node_modules/leaflet") || id.includes("node_modules/react-leaflet"))
            return "vendor-map";
          return undefined;
        },
      },
    },
  },
}));
