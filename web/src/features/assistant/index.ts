/**
 * Public API of the `assistant` feature (NL → spatial intent → geo query).
 * Events `intentResolved` and `clarificationRequested` are the contract for
 * other modules; the slice internals are private.
 */
export {
  assistantSlice,
  dialogReset,
  intentResolved,
  clarificationRequested,
  type AssistantState,
} from "./model/dialog-slice";
export { sendMessage, type AssistantDeps } from "./model/send-message";
export { registerAssistantListeners } from "./model/listeners";
