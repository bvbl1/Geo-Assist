import { createHttpClient } from "@/shared/api";
import { env, type DataMode } from "@/shared/config/env";
import { createLocalStorage, systemClock, type CoreServices, type KeyValueStorage } from "@/shared/services";
import { createHttpNlInterpreter } from "@/entities/spatial-intent";
import type { AssistantDeps } from "@/features/assistant";
import type { ExperimentsDeps } from "@/features/experiments";
import type { MockNetworkControl, SettingsDeps } from "@/features/settings";

/**
 * Composition root — the ONLY place that knows concrete implementations.
 * The container must satisfy the dependency interfaces declared by each feature
 * (AssistantDeps, ExperimentsDeps, SettingsDeps…); TypeScript checks it here.
 */
export interface Services extends CoreServices, AssistantDeps, ExperimentsDeps, SettingsDeps {
  /** Data mode the app was actually started with (settings may hold a pending change). */
  activeDataMode: DataMode;
}

export interface CompositionOptions {
  dataMode: DataMode;
  mock?: MockNetworkControl;
  storage?: KeyValueStorage;
  /** Overrides for tests. */
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  overrides?: Partial<Services>;
}

export function createServices({ dataMode, mock, storage, baseUrl, fetchImpl, overrides }: CompositionOptions): Services {
  const http = createHttpClient({ baseUrl: baseUrl ?? env.apiBase, fetchImpl });
  return {
    http,
    clock: systemClock,
    storage: storage ?? createLocalStorage(),
    // Today: REST endpoint answered by the rule-based mock. Thesis method → swap here.
    nl: createHttpNlInterpreter(http),
    activeDataMode: dataMode,
    mock,
    ...overrides,
  };
}
