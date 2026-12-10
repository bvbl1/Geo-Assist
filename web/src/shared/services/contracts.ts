/**
 * Infrastructure contracts. Features depend on these interfaces only; concrete
 * implementations are chosen in `app/composition.ts` (composition root) and injected
 * through `thunk.extraArgument`, the RTK Query base query and `ServicesContext`.
 */

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export type QueryValue = string | number | boolean | null | undefined | (string | number)[];

export interface HttpRequest {
  path: string;
  method?: HttpMethod;
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

export interface HttpClient {
  /** Resolves with the parsed JSON body; rejects with an `AppError`. */
  request<T>(request: HttpRequest): Promise<T>;
}

export interface Clock {
  now(): number;
}

export interface KeyValueStorage {
  get<T>(key: string): T | null;
  set<T>(key: string, value: T): void;
  remove(key: string): void;
}

/** Infrastructure every feature may rely on. Feature-specific deps extend this. */
export interface CoreServices {
  http: HttpClient;
  clock: Clock;
  storage: KeyValueStorage;
}
