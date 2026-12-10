import { describeIntent, type InterpretResult } from "@/entities/spatial-intent";
import type { ExpectedOutcome } from "./types";

const DISTANCE_TOLERANCE = 0.05;

/**
 * Compares the interpreter's final answer with the expected outcome. Only the
 * fields stated in the expectation are checked (partial specification).
 * Pure function — the core of the experiment methodology, covered by tests.
 */
export function evaluateOutcome(
  expected: ExpectedOutcome,
  actual: InterpretResult,
): { passed: boolean; mismatches: string[]; actualSummary: string } {
  const mismatches: string[] = [];
  if (actual.kind !== expected.kind) mismatches.push(`kind: ожидалось ${expected.kind}, получено ${actual.kind}`);

  const i = actual.intent;
  if (expected.kind === "query" && actual.kind === "query") {
    if (expected.category && i.target?.value.category !== expected.category)
      mismatches.push(`category: ${expected.category} ≠ ${i.target?.value.category ?? "—"}`);
    if (expected.anchorId && i.anchor?.value.id !== expected.anchorId)
      mismatches.push(`anchor: ${expected.anchorId} ≠ ${i.anchor?.value.id ?? "—"}`);
    if (expected.relation && i.relation?.value !== expected.relation)
      mismatches.push(`relation: ${expected.relation} ≠ ${i.relation?.value ?? "—"}`);
    if (expected.distance !== undefined) {
      const d = i.distance?.value;
      if (d === undefined || Math.abs(d - expected.distance) > expected.distance * DISTANCE_TOLERANCE)
        mismatches.push(`distance: ${expected.distance} ≠ ${d ?? "—"}`);
    }
    if (expected.limit !== undefined && actual.query.limit !== expected.limit)
      mismatches.push(`limit: ${expected.limit} ≠ ${actual.query.limit}`);
  }
  if (expected.kind === "clarification" && actual.kind === "clarification" && expected.clarifySlot && actual.clarification.slot !== expected.clarifySlot)
    mismatches.push(`clarify: ${expected.clarifySlot} ≠ ${actual.clarification.slot}`);

  const actualSummary =
    actual.kind === "query"
      ? describeIntent(i)
      : actual.kind === "clarification"
        ? `уточнение (${actual.clarification.slot}): ${actual.clarification.question}`
        : `не распознано: ${actual.reason}`;
  return { passed: mismatches.length === 0, mismatches, actualSummary };
}

export function describeExpected(e: ExpectedOutcome): string {
  if (e.kind === "clarification") return `уточнение${e.clarifySlot ? ` (${e.clarifySlot})` : ""}`;
  return [
    e.category,
    e.relation,
    e.distance !== undefined ? `${e.distance} м` : null,
    e.limit !== undefined ? `limit ${e.limit}` : null,
    e.anchorId ? `@${e.anchorId}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
