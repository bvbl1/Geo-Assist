import { createAction, createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { toAppError, type AppError } from "@/shared/api";
import type { Clock } from "@/shared/services";
import { advanceContext, newDialogContext, type InterpretResult, type NlInterpreter } from "@/entities/spatial-intent";
import { experimentsApi } from "../api/experiments-api";
import { evaluateOutcome } from "./evaluate";
import type { CaseResult, Run } from "./types";

export interface ExperimentsDeps {
  nl: NlInterpreter;
  clock: Clock;
}

export interface ActiveRun {
  requestId: string;
  suiteId: string;
  suiteName: string;
  done: number;
  passed: number;
  total: number;
  currentCase: string | null;
}

export interface RunState {
  active: ActiveRun | null;
  lastError: AppError | null;
}

/** Public event: a suite run finished and was saved. */
export const runFinished = createAction<{ suiteId: string; suiteName: string; runId: string; passed: number; total: number }>(
  "experiments/runFinished",
);

/** Interpreter version label recorded with each run (prototype). */
export const INTERPRETER_VERSION = "rules v0.4";
export const INTERPRETER_LABEL = `${INTERPRETER_VERSION} (prototype)`;

type Root = { experiments: RunState };
const createThunk = createAsyncThunk.withTypes<{ state: Root; extra: ExperimentsDeps; rejectValue: AppError }>();

/**
 * Runs every non-draft case of a suite through the injected `NlInterpreter`,
 * evaluates the final answer, reports progress through the store and saves the
 * run. Cancellable via `promise.abort()`; refuses to start a second run.
 */
export const runSuite = createThunk<Run, { suiteId: string; suiteName: string }>(
  "experiments/runSuite",
  async ({ suiteId, suiteName }, { extra, dispatch, signal, rejectWithValue }) => {
    try {
      const cases = (await dispatch(experimentsApi.endpoints.getCases.initiate(suiteId, { subscribe: false, forceRefetch: true })).unwrap()).filter(
        (c) => c.status !== "draft",
      );
      dispatch(runSlice.actions.runPlanned(cases.length));
      const startedAt = new Date(extra.clock.now()).toISOString();
      const results: CaseResult[] = [];
      for (const c of cases) {
        dispatch(runSlice.actions.caseStarted(c.title));
        let ctx = newDialogContext(`run-${suiteId}-${c.id}`);
        let last: InterpretResult | null = null;
        let clarifications = 0;
        const t0 = extra.clock.now();
        for (const message of c.messages) {
          if (signal.aborted) throw new DOMException("Run cancelled", "AbortError");
          last = await extra.nl.interpret({ message, context: ctx, source: "experiment" }, signal);
          if (last.kind === "clarification") clarifications++;
          ctx = advanceContext(ctx, last);
        }
        const verdict = evaluateOutcome(c.expected, last!);
        const result: CaseResult = {
          caseId: c.id,
          ...verdict,
          actualKind: last!.kind,
          clarifications,
          latencyMs: Math.round((extra.clock.now() - t0) / Math.max(1, c.messages.length)),
        };
        results.push(result);
        dispatch(runSlice.actions.caseEvaluated(result.passed));
      }
      if (!results.length) return rejectWithValue({ status: 0, code: "EMPTY_SUITE", message: "В наборе нет кейсов со статусом, отличным от «Черновик».", retryable: false });
      const run = await dispatch(
        experimentsApi.endpoints.createRun.initiate({
          suiteId,
          label: `${INTERPRETER_VERSION} · ${new Date(extra.clock.now()).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}`,
          interpreter: INTERPRETER_LABEL,
          startedAt,
          finishedAt: new Date(extra.clock.now()).toISOString(),
          results,
        }),
      ).unwrap();
      dispatch(runFinished({ suiteId, suiteName, runId: run.id, passed: run.passed, total: run.total }));
      return run;
    } catch (e) {
      return rejectWithValue(toAppError(e));
    }
  },
  { condition: (_arg, { getState }) => getState().experiments.active === null },
);

export const runSlice = createSlice({
  name: "experiments",
  initialState: { active: null, lastError: null } as RunState,
  reducers: {
    runPlanned: (s, a: PayloadAction<number>) => void (s.active && (s.active.total = a.payload)),
    caseStarted: (s, a: PayloadAction<string>) => void (s.active && (s.active.currentCase = a.payload)),
    caseEvaluated: (s, a: PayloadAction<boolean>) => {
      if (!s.active) return;
      s.active.done += 1;
      if (a.payload) s.active.passed += 1;
    },
  },
  extraReducers: (b) =>
    b
      .addCase(runSuite.pending, (s, { meta }) => {
        s.active = { requestId: meta.requestId, suiteId: meta.arg.suiteId, suiteName: meta.arg.suiteName, done: 0, passed: 0, total: 0, currentCase: null };
        s.lastError = null;
      })
      .addCase(runSuite.fulfilled, (s) => void (s.active = null))
      .addCase(runSuite.rejected, (s, { payload, meta }) => {
        if (meta.condition) return; // a run was already in progress — nothing started
        s.active = null;
        s.lastError = meta.aborted || payload?.code === "ABORTED" ? null : (payload ?? null);
      }),
  selectors: {
    selectActiveRun: (s) => s.active,
    selectRunError: (s) => s.lastError,
  },
});

export const { selectActiveRun, selectRunError } = runSlice.selectors;
