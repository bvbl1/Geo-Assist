import { describe, expect, it } from "vitest";
import { advanceContext, newDialogContext, type DialogContext } from "@/entities/spatial-intent";
import { interpret } from "./interpreter";

/** Runs a whole dialog through the mock interpreter, as the chat would. */
function dialog(messages: string[]) {
  let ctx: DialogContext = newDialogContext("t");
  let last: ReturnType<typeof interpret> | null = null;
  for (const message of messages) {
    last = interpret({ message, context: ctx });
    ctx = advanceContext(ctx, last);
  }
  return last!;
}

describe("rule-based interpreter (prototype)", () => {
  it("simple query", () => {
    const r = dialog(["Найди кафе рядом с AITU"]);
    expect(r.kind).toBe("query");
    expect(r.intent.target?.value.category).toBe("cafe");
    expect(r.intent.anchor?.value.id).toBe("aitu");
    expect(r.intent.relation?.value).toBe("near");
  });

  it("follow-up narrows the radius using dialog context", () => {
    const r = dialog(["Найди кафе рядом с AITU", "А теперь только в пределах 500 м"]);
    expect(r.kind).toBe("query");
    if (r.kind !== "query") return;
    expect(r.query.radius_m).toBe(500);
    expect(r.intent.anchor?.source).toBe("dialog");
    expect(r.intent.distance?.source).toBe("current");
  });

  it("nearest N", () => {
    const r = dialog(["покажи 3 ближайших коворкинга к EXPO"]);
    expect(r.kind === "query" && r.query.limit).toBe(3);
    expect(r.intent.relation?.value).toBe("nearest");
  });

  it("asks which university is meant, then accepts the answer", () => {
    const first = dialog(["кафе рядом с университетом"]);
    expect(first.kind).toBe("clarification");
    if (first.kind === "clarification") expect(first.clarification.options.length).toBe(3);
    const second = dialog(["кафе рядом с университетом", "AITU"]);
    expect(second.kind).toBe("query");
    expect(second.intent.anchor?.source).toBe("clarification");
  });

  it("'Центральный парк' is an anchor, not the category 'парк'", () => {
    const r = dialog(["кафе возле Центрального парка"]);
    expect(r.intent.anchor?.value.id).toBe("central-park");
    expect(r.intent.target?.value.category).toBe("cafe");
  });

  it("km units and cancelling the distance", () => {
    expect(dialog(["парки возле Хан Шатыра в радиусе 2 км"]).intent.distance?.value).toBe(2000);
    const r = dialog(["кафе рядом с AITU в пределах 300 м", "без ограничения по расстоянию"]);
    expect(r.intent.distance).toBeNull();
    expect(r.intent.relation?.value).toBe("near");
  });

  it("unknown reference object → targeted clarification", () => {
    const r = dialog(["музеи рядом с ботаническим садом"]);
    expect(r.kind === "clarification" && r.clarification.reason).toBe("unknown");
  });

  it("unsupported input", () => {
    expect(dialog(["привет, как дела"]).kind).toBe("unsupported");
  });
});
