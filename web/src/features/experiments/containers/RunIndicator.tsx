import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAppSelector } from "@/shared/model/hooks";
import { selectActiveRun } from "../model/run-slice";

/** Compact progress chip for the top bar: visible on every screen while a run is going. */
export function RunIndicator() {
  const run = useAppSelector(selectActiveRun);
  if (!run) return null;
  return (
    <Link
      to={`/experiments/${run.suiteId}`}
      className="hidden items-center gap-2 rounded-lg bg-brand-soft px-2.5 py-1.5 text-xs font-medium text-brand sm:inline-flex"
      title={run.suiteName}
    >
      <Loader2 className="size-3.5 animate-spin" />
      Прогон {run.done}/{run.total || "…"}
    </Link>
  );
}
