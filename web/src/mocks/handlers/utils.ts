import { delay, HttpResponse, type DefaultBodyType, type HttpResponseResolver, type PathParams } from "msw";

/** All mock routes match any origin, so they work in the browser and in Node tests. */
export const API = "*/api/v1";

/** Runtime knobs set from the Settings screen (latency / failure injection). */
export const runtime = { latencyMs: 0, errorRate: 0 };

export const ok = <T,>(data: T, status = 200) => HttpResponse.json({ data }, { status });

export const page = <T,>(items: T[], limit: number, offset: number) =>
  HttpResponse.json({
    data: items.slice(offset, offset + limit),
    pagination: { limit, offset, has_more: offset + limit < items.length },
  });

export const fail = (status: number, code: string, message: string) =>
  HttpResponse.json({ error: { code, message, details: [], request_id: "mock-" + Date.now().toString(36) } }, { status });

export const noContent = () => new HttpResponse(null, { status: 204 });

/**
 * Wraps a resolver with simulated network conditions. Lets the defense demo show
 * loading skeletons and error/retry states on demand.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Resolver<P extends PathParams> = HttpResponseResolver<P, DefaultBodyType, any>;

export function simulated<P extends PathParams = PathParams>(resolver: Resolver<P>): Resolver<P> {
  return async (info) => {
    if (runtime.latencyMs > 0) await delay(runtime.latencyMs);
    if (runtime.errorRate > 0 && Math.random() < runtime.errorRate)
      return fail(503, "SERVICE_UNAVAILABLE", "Симулированный сбой mock-API");
    return resolver(info);
  };
}

export const intParam = (url: URL, name: string, fallback: number, min = 0, max = 100) => {
  const raw = url.searchParams.get(name);
  const n = raw === null ? fallback : Number(raw);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.trunc(n))) : fallback;
};
