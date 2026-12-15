import { createAsyncThunk } from "@reduxjs/toolkit";
import { toAppError, type AppError } from "@/shared/api";
import type { Clock } from "@/shared/services";
import { placeApi } from "@/entities/place";
import type { DialogContext, InterpretResult, NlInterpreter } from "@/entities/spatial-intent";
import type { AssistantState } from "./dialog-slice";

/** What this feature needs from the composition root (interface segregation). */
export interface AssistantDeps {
  nl: NlInterpreter;
  clock: Clock;
}

export interface SendResult {
  result: InterpretResult;
  resultCount: number | null;
  latencyMs: number;
  searchError?: AppError;
}

type Root = { assistant: AssistantState };

const createThunk = createAsyncThunk.withTypes<{ state: Root; extra: AssistantDeps; rejectValue: AppError }>();

/** Builds the dialog context the (stateless) interpreter needs from the slice. */
export function dialogContextOf(s: AssistantState): DialogContext {
  const userTurns = s.turns.filter((t) => t.role === "user").length;
  return {
    dialogId: s.dialogId,
    // `pending` has already appended the current user turn.
    turn: Math.max(0, userTurns - 1),
    intent: s.intents.at(-1)!,
    pendingSlot: s.pendingSlot,
  };
}

/**
 * One chat turn: interpret the message (injected `NlInterpreter`), and if it
 * produced an executable query, run it through the shared catalog API (results
 * land in the RTK Query cache, where the map and list read them).
 * Starting a new message aborts this one (see useAssistant → useLatest).
 */
export const sendMessage = createThunk<SendResult, string>(
  "assistant/sendMessage",
  async (text, { extra, getState, signal, dispatch, rejectWithValue }) => {
    const started = extra.clock.now();
    let result: InterpretResult;
    try {
      result = await extra.nl.interpret({ message: text, context: dialogContextOf(getState().assistant), source: "chat" }, signal);
    } catch (e) {
      return rejectWithValue(toAppError(e));
    }

    let resultCount: number | null = null;
    let searchError: AppError | undefined;
    if (result.kind === "query") {
      dispatch({ type: "assistant/searchStarted" });
      const request = dispatch(placeApi.endpoints.searchPlaces.initiate(result.query, { subscribe: false }));
      signal.addEventListener("abort", () => request.abort());
      try {
        resultCount = (await request.unwrap()).data.length;
      } catch (e) {
        searchError = toAppError(e);
      }
    }
    return { result, resultCount, latencyMs: extra.clock.now() - started, searchError };
  },
);
