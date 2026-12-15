import { useCallback, useRef } from "react";
import { useAppDispatch, useAppSelector } from "@/shared/model/hooks";
import { runSuite, selectActiveRun, selectRunError } from "../model/run-slice";

/** Start / cancel a suite run; progress comes from the global `experiments` slice,
 *  so it survives navigation and is visible from anywhere (e.g. the top bar). */
export function useSuiteRun(suiteId: string, suiteName: string) {
  const dispatch = useAppDispatch();
  const active = useAppSelector(selectActiveRun);
  const error = useAppSelector(selectRunError);
  const promise = useRef<{ abort: () => void } | null>(null);
  const start = useCallback(() => {
    promise.current = dispatch(runSuite({ suiteId, suiteName }));
  }, [dispatch, suiteId, suiteName]);
  const cancel = useCallback(() => promise.current?.abort(), []);
  return {
    activeHere: active?.suiteId === suiteId ? active : null,
    otherRunning: Boolean(active && active.suiteId !== suiteId),
    error,
    start,
    cancel,
  };
}
