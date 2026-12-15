import { useCallback, useMemo } from "react";
import { createSelector } from "@reduxjs/toolkit";
import { skipToken } from "@reduxjs/toolkit/query";
import { useSearchPlacesQuery } from "@/entities/place";
import { diffIntent } from "@/entities/spatial-intent";
import { useLatest } from "@/shared/hooks";
import { useAppDispatch, useAppSelector } from "@/shared/model/hooks";
import {
  dialogReset,
  intentVersionInspected,
  placeSelected,
  selectInspectedVersion,
  selectIntents,
  selectLastQuery,
  selectSelectedPlaceId,
  selectStatus,
  selectTurns,
} from "../model/dialog-slice";
import { sendMessage } from "../model/send-message";

/** Chat facade: messages + send/abort semantics. */
export function useChat() {
  const dispatch = useAppDispatch();
  const turns = useAppSelector(selectTurns);
  const status = useAppSelector(selectStatus);
  const keepLatest = useLatest<{ abort: () => void }>();
  const send = useCallback(
    (text: string) => {
      const t = text.trim();
      return t ? keepLatest(dispatch(sendMessage(t))) : null;
    },
    [dispatch, keepLatest],
  );
  const reset = useCallback(() => dispatch(dialogReset()), [dispatch]);
  return { turns, status, busy: status !== "idle", send, reset };
}

const selectInspection = createSelector(
  [selectIntents, selectInspectedVersion],
  (intents, inspected) => {
    const index = inspected === null ? intents.length - 1 : Math.max(0, intents.findIndex((i) => i.version === inspected));
    const intent = intents[index]!;
    const previous = index > 0 ? intents[index - 1]! : null;
    return {
      intent,
      previous,
      diff: diffIntent(previous, intent),
      versions: intents.slice(1).map((i) => i.version),
      selectedVersion: intent.version,
      isLatest: index === intents.length - 1,
    };
  },
);

/** Intent inspector facade: selected version, diff to the previous one, version list. */
export function useIntentInspector() {
  const dispatch = useAppDispatch();
  const inspection = useAppSelector(selectInspection);
  const inspect = useCallback((v: number | null) => dispatch(intentVersionInspected(v)), [dispatch]);
  return { ...inspection, inspect };
}

/** Results of the last executed query, read from the shared RTK Query cache. */
export function useAssistantResults() {
  const dispatch = useAppDispatch();
  const query = useAppSelector(selectLastQuery);
  const selectedId = useAppSelector(selectSelectedPlaceId);
  const status = useAppSelector(selectStatus);
  const result = useSearchPlacesQuery(query ?? skipToken);
  const places = useMemo(() => result.data?.data ?? [], [result.data]);
  const select = useCallback((id: string | null) => dispatch(placeSelected(id)), [dispatch]);
  return { query, places, selectedId, select, result, searching: status === "searching" };
}
