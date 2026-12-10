import type { TypedStartListening } from "@reduxjs/toolkit";
import { clarificationRequested, intentResolved, type AssistantState } from "./dialog-slice";
import { sendMessage } from "./send-message";

type Root = { assistant: AssistantState };

/**
 * Translates the thunk outcome into explicit domain events. Other modules
 * subscribe to `intentResolved` / `clarificationRequested` and never depend on
 * the thunk or the slice shape.
 */
export function registerAssistantListeners(startListening: TypedStartListening<Root>) {
  startListening({
    actionCreator: sendMessage.fulfilled,
    effect: ({ payload }, api) => {
      const { result, resultCount } = payload;
      if (result.kind === "query") api.dispatch(intentResolved({ intent: result.intent, query: result.query, resultCount }));
      if (result.kind === "clarification")
        api.dispatch(clarificationRequested({ question: result.clarification.question, slot: result.clarification.slot }));
    },
  });
}
