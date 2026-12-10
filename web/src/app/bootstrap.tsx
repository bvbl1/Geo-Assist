import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createLocalStorage } from "@/shared/services";
import { restoreSettings, SETTINGS_STORAGE_KEY, type MockNetworkControl } from "@/features/settings";
import { loadNotifications, notificationsRestored } from "@/features/notifications";
import { createServices } from "./composition";
import { makeStore } from "./store";
import { AppProviders } from "./providers";
import { AppRoutes } from "./router";
import "./styles.css";

/**
 * Bootstrap:
 * 1. read persisted settings (they decide the data mode);
 * 2. start the fake backend (MSW) — all of it in mock mode, research API in live mode;
 * 3. build the service container and the store; 4. render.
 */
export async function bootstrap() {
  const storage = createLocalStorage();
  const settings = restoreSettings(storage.get(SETTINGS_STORAGE_KEY));

  let mock: MockNetworkControl | undefined;
  try {
    const { startMockApi } = await import("@/mocks");
    mock = await startMockApi(settings.dataMode);
    mock.configure({ latencyMs: settings.mockLatencyMs, errorRate: settings.mockErrorRate });
  } catch (error) {
    console.error("[GeoAssist] mock API failed to start", error);
  }

  const services = createServices({ dataMode: settings.dataMode, mock, storage });
  const store = makeStore(services, { settings });
  store.dispatch(notificationsRestored(loadNotifications(storage)));

  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <AppProviders store={store} services={services}>
        <AppRoutes />
      </AppProviders>
    </StrictMode>,
  );
}

