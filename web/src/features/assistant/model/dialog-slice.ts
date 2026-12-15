import { createAction, createSlice, nanoid, type PayloadAction } from "@reduxjs/toolkit";
import type { AppError } from "@/shared/api";
import {
  EMPTY_INTENT,
  type ClarificationOption,
  type GeoQuery,
  type InterpretResult,
  type Slot,
  type SpatialIntent,
} from "@/entities/spatial-intent";
import { sendMessage } from "./send-message";

export interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  text: string;
  at: number;
  kind?: InterpretResult["kind"] | "error";
  options?: ClarificationOption[];
  intentVersion?: number;
  query?: GeoQuery;
  resultCount?: number;
  latencyMs?: number;
  error?: AppError;
  /** For failed turns: the user message to re-send. */
  retryText?: string;
}

export interface AssistantState {
  dialogId: string;
  turns: ChatTurn[];
  /** Every version of the spatial intent, oldest first (index 0 = empty). */
  intents: SpatialIntent[];
  pendingSlot: Slot | null;
  status: "idle" | "interpreting" | "searching";
  activeRequestId: string | null;
  lastQuery: GeoQuery | null;
  selectedPlaceId: string | null;
  /** Intent version shown in the inspector; null = latest. */
  inspectedVersion: number | null;
}

const initialState = (): AssistantState => ({
  dialogId: "dlg-" + nanoid(8),
  turns: [],
  intents: [EMPTY_INTENT],
  pendingSlot: null,
  status: "idle",
  activeRequestId: null,
  lastQuery: null,
  selectedPlaceId: null,
  inspectedVersion: null,
});

/* ---------- Public domain events (other modules may listen to these) ---------- */
export const intentResolved = createAction<{ intent: SpatialIntent; query: GeoQuery; resultCount: number | null }>(
  "assistant/intentResolved",
);
export const clarificationRequested = createAction<{ question: string; slot: Slot }>("assistant/clarificationRequested");

export const assistantSlice = createSlice({
  name: "assistant",
  initialState,
  reducers: {
    dialogReset: () => initialState(),
    placeSelected: (s, a: PayloadAction<string | null>) => void (s.selectedPlaceId = a.payload),
    intentVersionInspected: (s, a: PayloadAction<number | null>) => void (s.inspectedVersion = a.payload),
    searchStarted: (s) => void (s.status = "searching"),
  },
  extraReducers: (builder) => {
    builder
      .addCase(sendMessage.pending, (s, { meta }) => {
        s.turns.push({ id: meta.requestId, role: "user", text: meta.arg, at: Date.now() });
        s.status = "interpreting";
        s.activeRequestId = meta.requestId;
        s.inspectedVersion = null;
      })
      .addCase(sendMessage.fulfilled, (s, { payload, meta }) => {
        if (meta.requestId !== s.activeRequestId) return; // stale answer of a superseded message
        const { result, resultCount, latencyMs, searchError } = payload;
        const turn: ChatTurn = {
          id: "a-" + meta.requestId,
          role: "assistant",
          at: Date.now(),
          kind: result.kind,
          latencyMs,
          intentVersion: result.intent.version,
          text:
            result.kind === "query"
              ? result.explanation
              : result.kind === "clarification"
                ? result.clarification.question
                : result.reason,
        };
        if (result.kind === "clarification") turn.options = result.clarification.options;
        if (result.kind === "query") {
          turn.query = result.query;
          turn.resultCount = resultCount ?? undefined;
          if (searchError) turn.error = searchError;
          s.lastQuery = result.query;
          s.selectedPlaceId = null;
        }
        s.turns.push(turn);
        if (result.intent.version !== s.intents.at(-1)?.version) s.intents.push(result.intent);
        s.pendingSlot = result.kind === "clarification" ? result.clarification.slot : null;
        s.status = "idle";
        s.activeRequestId = null;
      })
      .addCase(sendMessage.rejected, (s, { meta, payload }) => {
        if (meta.requestId !== s.activeRequestId) return;
        s.status = "idle";
        s.activeRequestId = null;
        if (meta.aborted) return;
        s.turns.push({
          id: "e-" + meta.requestId,
          role: "assistant",
          at: Date.now(),
          kind: "error",
          text: payload?.message ?? "Не удалось обработать сообщение.",
          error: payload,
          retryText: meta.arg,
        });
      });
  },
  selectors: {
    selectTurns: (s) => s.turns,
    selectStatus: (s) => s.status,
    selectIntents: (s) => s.intents,
    selectCurrentIntent: (s) => s.intents.at(-1)!,
    selectLastQuery: (s) => s.lastQuery,
    selectSelectedPlaceId: (s) => s.selectedPlaceId,
    selectInspectedVersion: (s) => s.inspectedVersion,
    selectPendingSlot: (s) => s.pendingSlot,
    selectDialogId: (s) => s.dialogId,
  },
});

export const { dialogReset, placeSelected, intentVersionInspected, searchStarted } = assistantSlice.actions;
export const {
  selectTurns,
  selectStatus,
  selectIntents,
  selectCurrentIntent,
  selectLastQuery,
  selectSelectedPlaceId,
  selectInspectedVersion,
  selectPendingSlot,
} = assistantSlice.selectors;
