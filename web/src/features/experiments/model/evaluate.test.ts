import { advanceContext, newDialogContext, type InterpretResult } from "@/entities/spatial-intent";
import { interpret } from "@/mocks/nl/interpreter";
import { evaluateOutcome } from "./evaluate";

/** Runs a multi-turn dialog through the rule-based interpreter and returns the last answer. */
function finalAnswer(turns: string[]): InterpretResult {
  let ctx = newDialogContext("test");
  let last: InterpretResult | undefined;
  for (const text of turns) {
    last = { ...interpret({ message: text, context: ctx }), processingMs: 1 } as InterpretResult;
    ctx = advanceContext(ctx, last);
  }
  return last!;
}

describe("evaluateOutcome", () => {
  it("passes when every stated field matches (partial specification)", () => {
    const r = evaluateOutcome({ kind: "query", category: "cafe", relation: "within", distance: 500 }, finalAnswer(["кафе рядом с AITU", "а теперь в пределах 500 м"]));
    expect(r.mismatches).toEqual([]);
    expect(r.passed).toBe(true);
  });

  it("tolerates a 5% distance difference but not more", () => {
    const answer = finalAnswer(["кафе в пределах 520 м от AITU"]);
    expect(evaluateOutcome({ kind: "query", distance: 500 }, answer).passed).toBe(true);
    expect(evaluateOutcome({ kind: "query", distance: 400 }, answer).passed).toBe(false);
  });

  it("reports the kind mismatch when a clarification was expected", () => {
    const r = evaluateOutcome({ kind: "clarification", clarifySlot: "anchor" }, finalAnswer(["кафе рядом с AITU"]));
    expect(r.passed).toBe(false);
    expect(r.mismatches[0]).toMatch(/kind/);
  });

  it("checks the clarified slot", () => {
    const answer = finalAnswer(["кафе рядом с университетом"]);
    expect(answer.kind).toBe("clarification");
    expect(evaluateOutcome({ kind: "clarification", clarifySlot: "anchor" }, answer).passed).toBe(true);
  });
});
