import type { DataMode } from "@/shared/config/env";
import { catalogHandlers } from "./handlers/catalog";
import { researchHandlers } from "./handlers/research";
import { runtime } from "./handlers/utils";
import { catalogDb } from "./db/catalog";
import { researchDb } from "./db/research";

/**
 * Fake backend (MSW). In `mock` mode it serves the whole API; in `live` mode only
 * the research API that the Go backend does not provide yet — everything else
 * passes through to the real server.
 */
export const handlersFor = (mode: DataMode) =>
  mode === "mock" ? [...researchHandlers, ...catalogHandlers] : researchHandlers;

export interface MockControl {
  configure(options: { latencyMs: number; errorRate: number }): void;
  resetData(): void;
}

export const mockControl: MockControl = {
  configure({ latencyMs, errorRate }) {
    runtime.latencyMs = latencyMs;
    runtime.errorRate = errorRate;
  },
  resetData() {
    catalogDb.reset();
    researchDb.reset();
  },
};

export async function startMockApi(mode: DataMode): Promise<MockControl> {
  const { setupWorker } = await import("msw/browser");
  const worker = setupWorker(...handlersFor(mode));
  await worker.start({
    onUnhandledFrame: "bypass",
    quiet: true,
    serviceWorker: { url: "/mockServiceWorker.js" },
  });
  return mockControl;
}
