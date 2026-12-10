import { setupServer } from "msw/node";
import { handlersFor, mockControl } from "@/mocks";
import { createMemoryStorage } from "@/shared/services";
import { sendMessage } from "@/features/assistant";
import { runSuite } from "@/features/experiments";
import { createServices } from "./composition";
import { makeStore } from "./store";

/**
 * Integration: real store + listeners + HTTP client, backend = MSW handlers in Node.
 * Verifies the cross-module flows wired in app/listeners.ts.
 */
const server = setupServer(...handlersFor("mock"));

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
beforeEach(() => {
  localStorage.clear();
  mockControl.resetData();
  mockControl.configure({ latencyMs: 0, errorRate: 0 });
});

function setup() {
  const services = createServices({ dataMode: "mock", storage: createMemoryStorage(), baseUrl: "http://localhost/api/v1" });
  return makeStore(services);
}

describe("app wiring", () => {
  it("assistant: message → intent → geo search, context kept across turns", async () => {
    const store = setup();
    await store.dispatch(sendMessage("кафе рядом с AITU"));
    const second = await store.dispatch(sendMessage("а теперь в пределах 500 м"));
    expect(second.meta.requestStatus).toBe("fulfilled");
    const { assistant } = store.getState();
    expect(assistant.intents).toHaveLength(3); // empty + 2 versions
    const intent = assistant.intents.at(-1)!;
    expect(intent.target?.source).toBe("dialog");
    expect(intent.distance).toMatchObject({ value: 500, source: "current" });
    expect(assistant.lastQuery).toMatchObject({ radius_m: 500, category: "cafe" });
  });

  it("experiments → notifications: a finished run produces a notification", async () => {
    const store = setup();
    const result = await store.dispatch(runSuite({ suiteId: "suite-baseline", suiteName: "Baseline" }));
    expect(result.meta.requestStatus).toBe("fulfilled");
    const notes = Object.values(store.getState().notifications.entities);
    expect(notes.some((n) => n?.title.startsWith("Прогон завершён"))).toBe(true);
    expect(store.getState().experiments.active).toBeNull();
  });

  it("server error → global 'server unavailable' notification", async () => {
    mockControl.configure({ latencyMs: 0, errorRate: 1 });
    const store = setup();
    const { placeApi } = await import("@/entities/place");
    await store.dispatch(placeApi.endpoints.getCategories.initiate());
    const notes = Object.values(store.getState().notifications.entities);
    expect(notes.some((n) => n?.title === "Сервер недоступен")).toBe(true);
  });
});
