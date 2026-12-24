import { http } from "msw";
import type { InterpretInput } from "@/entities/spatial-intent";
import { interpret } from "../nl/interpreter";
import { analyticsSummary, researchDb, type CaseDto, type CaseResultDto, type RunDto } from "../db/research";
import { queryLog } from "../db/query-log";
import { API, fail, intParam, noContent, ok, simulated } from "./utils";

const now = () => new Date().toISOString();
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function suiteView(suiteId: string) {
  const db = researchDb.get();
  const suite = db.suites.find((s) => s.id === suiteId);
  if (!suite) return null;
  const cases = db.cases.filter((c) => c.suiteId === suiteId);
  const runs = db.runs.filter((r) => r.suiteId === suiteId).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const last = runs[0];
  return {
    ...suite,
    caseCount: cases.length,
    statusCounts: {
      draft: cases.filter((c) => c.status === "draft").length,
      ready: cases.filter((c) => c.status === "ready").length,
      passed: cases.filter((c) => c.status === "passed").length,
      failed: cases.filter((c) => c.status === "failed").length,
    },
    runCount: runs.length,
    lastRunAt: last?.startedAt ?? null,
    passRate: last ? last.passed / last.total : null,
  };
}

/**
 * Research API that the Go backend does not have yet. Mocked in both data modes.
 *  - POST /nl/interpret                       NL message → spatial intent / clarification
 *  - /research/suites, /cases, /runs          experiment management
 *  - GET /research/analytics/summary          dashboard aggregates
 *  - GET /research/query-log?size=N           interpreter log (data grid, Assignment 2)
 */
export const researchHandlers = [
  http.post(
    `${API}/nl/interpret`,
    simulated(async ({ request }) => {
      const input = (await request.json()) as InterpretInput;
      if (!input?.message?.trim() || !input.context) return fail(400, "VALIDATION_ERROR", "message and context are required");
      const started = performance.now();
      const result = interpret(input);
      // Synthetic model time so that latency metrics are not all ~0 ms.
      const processingMs = Math.round(performance.now() - started + 30 + input.message.length * 1.5 + Math.random() * 60);
      researchDb.update((db) => {
        db.log.push({
          id: newId("log"),
          at: now(),
          dialogId: input.context.dialogId,
          source: input.source ?? "chat",
          kind: result.kind,
          relation: result.intent.relation?.value ?? null,
          category: result.intent.target?.value.category ?? null,
          anchorId: result.kind === "query" ? (result.intent.anchor?.value.id ?? null) : null,
          clarification: result.kind === "clarification" ? `${result.clarification.slot}:${result.clarification.reason}` : null,
          processingMs,
        });
        if (db.log.length > 2000) db.log.splice(0, db.log.length - 2000);
      });
      return ok({ ...result, processingMs });
    }),
  ),

  /* ---------- suites ---------- */
  http.get(`${API}/research/suites`, simulated(() => ok(researchDb.get().suites.map((s) => suiteView(s.id)!)))),
  http.get(
    `${API}/research/suites/:id`,
    simulated(({ params }) => {
      const view = suiteView(String(params.id));
      return view ? ok(view) : fail(404, "NOT_FOUND", "Suite not found");
    }),
  ),
  http.post(
    `${API}/research/suites`,
    simulated(async ({ request }) => {
      const body = (await request.json()) as { name: string; description?: string };
      if (!body.name?.trim()) return fail(400, "VALIDATION_ERROR", "name is required");
      const suite = { id: newId("suite"), name: body.name.trim(), description: body.description?.trim() ?? "", createdAt: now() };
      researchDb.update((db) => void db.suites.push(suite));
      return ok(suiteView(suite.id), 201);
    }),
  ),
  http.delete(
    `${API}/research/suites/:id`,
    simulated(({ params }) => {
      const id = String(params.id);
      researchDb.update((db) => {
        db.suites = db.suites.filter((s) => s.id !== id);
        db.cases = db.cases.filter((c) => c.suiteId !== id);
        db.runs = db.runs.filter((r) => r.suiteId !== id);
      });
      return noContent();
    }),
  ),

  /* ---------- cases ---------- */
  http.get(
    `${API}/research/suites/:id/cases`,
    simulated(({ params }) => ok(researchDb.get().cases.filter((c) => c.suiteId === params.id))),
  ),
  http.post(
    `${API}/research/suites/:id/cases`,
    simulated(async ({ params, request }) => {
      const body = (await request.json()) as Pick<CaseDto, "title" | "messages" | "expected" | "tags" | "status">;
      if (!body.title?.trim() || !body.messages?.length) return fail(400, "VALIDATION_ERROR", "title and messages are required");
      const c: CaseDto = {
        id: newId("case"),
        suiteId: String(params.id),
        title: body.title.trim(),
        messages: body.messages,
        expected: body.expected,
        tags: body.tags ?? [],
        status: body.status ?? "draft",
        lastResult: null,
        createdAt: now(),
        updatedAt: now(),
      };
      researchDb.update((db) => void db.cases.push(c));
      return ok(c, 201);
    }),
  ),
  http.patch(
    `${API}/research/cases/:id`,
    simulated(async ({ params, request }) => {
      const patch = (await request.json()) as Partial<CaseDto>;
      let updated: CaseDto | undefined;
      researchDb.update((db) => {
        const c = db.cases.find((x) => x.id === params.id);
        if (!c) return;
        Object.assign(c, patch, { id: c.id, suiteId: c.suiteId, updatedAt: now() });
        updated = c;
      });
      return updated ? ok(updated) : fail(404, "NOT_FOUND", "Case not found");
    }),
  ),
  http.delete(
    `${API}/research/cases/:id`,
    simulated(({ params }) => {
      researchDb.update((db) => void (db.cases = db.cases.filter((c) => c.id !== params.id)));
      return noContent();
    }),
  ),

  /* ---------- runs ---------- */
  http.get(
    `${API}/research/suites/:id/runs`,
    simulated(({ params }) =>
      ok(
        researchDb
          .get()
          .runs.filter((r) => r.suiteId === params.id)
          .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
          .map(({ results: _r, ...run }) => run),
      ),
    ),
  ),
  http.get(
    `${API}/research/runs/:id`,
    simulated(({ params }) => {
      const run = researchDb.get().runs.find((r) => r.id === params.id);
      return run ? ok(run) : fail(404, "NOT_FOUND", "Run not found");
    }),
  ),
  http.post(
    `${API}/research/runs`,
    simulated(async ({ request }) => {
      const body = (await request.json()) as Pick<RunDto, "suiteId" | "label" | "interpreter" | "startedAt" | "finishedAt"> & {
        results: CaseResultDto[];
      };
      if (!body.results?.length) return fail(400, "VALIDATION_ERROR", "results are required");
      const results = body.results;
      const run: RunDto = {
        ...body,
        id: newId("run"),
        total: results.length,
        passed: results.filter((r) => r.passed).length,
        clarifications: results.reduce((s, r) => s + r.clarifications, 0),
        avgLatencyMs: Math.round(results.reduce((s, r) => s + r.latencyMs, 0) / results.length),
        results,
      };
      researchDb.update((db) => {
        db.runs.push(run);
        for (const r of results) {
          const c = db.cases.find((x) => x.id === r.caseId);
          if (c) Object.assign(c, { status: r.passed ? "passed" : "failed", lastResult: r, updatedAt: now() });
        }
      });
      return ok(run, 201);
    }),
  ),

  /* ---------- analytics ---------- */
  http.get(
    `${API}/research/analytics/summary`,
    simulated(({ request }) => {
      const url = new URL(request.url);
      const period = (url.searchParams.get("period") ?? "30d") as "7d" | "30d" | "all";
      return ok(analyticsSummary(period, url.searchParams.get("suiteId") ?? undefined));
    }),
  ),
  http.get(
    `${API}/research/query-log`,
    simulated(({ request }) => {
      const size = intParam(new URL(request.url), "size", 5000, 1, 50_000);
      return ok(queryLog(size));
    }),
  ),
];
