import { createAppError, toAppError } from "./errors";
import type { HttpClient, HttpRequest, QueryValue } from "../services/contracts";

export interface HttpClientOptions {
  baseUrl: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export function buildQuery(query: Record<string, QueryValue> = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) value.forEach((v) => params.append(key, String(v)));
    else params.set(key, String(value));
  }
  const s = params.toString();
  return s ? "?" + s : "";
}

/**
 * Fetch-based client for the GeoAssist API contract:
 * - cookie session (`credentials: same-origin`), CSRF marker header on mutations;
 * - error envelope `{ error: { code, message, details, request_id } }` → `AppError`;
 * - timeout + caller cancellation via AbortSignal.
 */
export function createHttpClient({
  baseUrl,
  timeoutMs = 15000,
  fetchImpl,
}: HttpClientOptions): HttpClient {
  return {
    async request<T>({ path, method = "GET", query, body, signal }: HttpRequest): Promise<T> {
      const doFetch = fetchImpl ?? globalThis.fetch.bind(globalThis);
      const signals = [AbortSignal.timeout(timeoutMs), ...(signal ? [signal] : [])];
      let response: Response;
      try {
        response = await doFetch(baseUrl + path + buildQuery(query), {
          method,
          credentials: "same-origin",
          signal: AbortSignal.any(signals),
          headers: {
            Accept: "application/json",
            ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
            ...(method !== "GET" ? { "X-GeoAssist-CSRF": "1" } : {}),
          },
          ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        });
      } catch (error) {
        throw toAppError(error);
      }
      if (response.status === 204) return undefined as T;
      let json: unknown;
      try {
        json = await response.json();
      } catch {
        throw createAppError(response.status, "INVALID_RESPONSE");
      }
      if (!response.ok) {
        const e = (json as { error?: Record<string, unknown> })?.error ?? {};
        throw createAppError(
          response.status,
          (e.code as string) ?? (response.status >= 500 ? "INTERNAL" : "BAD_REQUEST"),
          e.message as string | undefined,
          {
            details: (e.details as { field: string; reason: string }[]) ?? [],
            requestId: (e.request_id as string) ?? response.headers.get("X-Request-ID") ?? "",
          },
        );
      }
      return json as T;
    },
  };
}
