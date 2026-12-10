import type { CategoryCode } from "@/entities/place";
import type { Relation, Slot } from "@/entities/spatial-intent";

/**
 * Task-management domain of the console, mapped onto the thesis experiments:
 *   Suite = project, TestCase = task (with a workflow status), Run = execution.
 */
export type CaseStatus = "draft" | "ready" | "passed" | "failed";

export const CASE_STATUSES: { value: CaseStatus; label: string }[] = [
  { value: "draft", label: "Черновик" },
  { value: "ready", label: "Готов к прогону" },
  { value: "passed", label: "Пройден" },
  { value: "failed", label: "Провален" },
];

export interface ExpectedOutcome {
  kind: "query" | "clarification";
  category?: CategoryCode;
  anchorId?: string;
  relation?: Relation;
  distance?: number;
  limit?: number;
  clarifySlot?: Slot;
}

export interface CaseResult {
  caseId: string;
  passed: boolean;
  actualKind: string;
  actualSummary: string;
  mismatches: string[];
  clarifications: number;
  latencyMs: number;
}

export interface TestCase {
  id: string;
  suiteId: string;
  title: string;
  messages: string[];
  expected: ExpectedOutcome;
  status: CaseStatus;
  tags: string[];
  lastResult: CaseResult | null;
  createdAt: string;
  updatedAt: string;
}

export type CaseDraft = Pick<TestCase, "title" | "messages" | "expected" | "tags" | "status">;

export interface Suite {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  caseCount: number;
  statusCounts: Record<CaseStatus, number>;
  runCount: number;
  lastRunAt: string | null;
  passRate: number | null;
}

export interface RunSummary {
  id: string;
  suiteId: string;
  label: string;
  interpreter: string;
  startedAt: string;
  finishedAt: string;
  total: number;
  passed: number;
  clarifications: number;
  avgLatencyMs: number;
}

export interface Run extends RunSummary {
  results: CaseResult[];
}
