import { describe, expect, it } from "vitest";
import { applyTurn, diffIntent, EMPTY_INTENT, findGap, toGeoQuery } from "./rules";
import type { AnchorSpec, ParsedTurn, SpatialIntent, TargetSpec } from "./types";

const cafe: TargetSpec = { category: "cafe", tags: [], label: "кафе" };
const library: TargetSpec = { category: "library", tags: [], label: "библиотеки" };
const aitu: AnchorSpec = { id: "aitu", name: "AITU", latitude: 51.09, longitude: 71.41 };
const bayterek: AnchorSpec = { id: "bayterek", name: "Байтерек", latitude: 51.12, longitude: 71.43 };

/** Feed a dialog of parsed turns through the update rules. */
function run(turns: ParsedTurn[], answering: (i: number) => "anchor" | null = () => null): SpatialIntent {
  return turns.reduce((intent, parsed, i) => applyTurn(intent, parsed, { turn: i + 1, answering: answering(i) }), EMPTY_INTENT);
}

describe("applyTurn — update rules", () => {
  it("adds constraints stated in the message with source=current", () => {
    const i = run([{ target: cafe, anchor: aitu, relation: "near" }]);
    expect(i.target).toEqual({ value: cafe, source: "current", turn: 1 });
    expect(i.anchor?.source).toBe("current");
    expect(i.version).toBe(1);
  });

  it("inherits unmentioned constraints from the dialog (source=dialog)", () => {
    const i = run([{ target: cafe, anchor: aitu }, { distance: 500, relation: "within" }]);
    expect(i.target?.source).toBe("dialog");
    expect(i.anchor?.source).toBe("dialog");
    expect(i.distance).toEqual({ value: 500, source: "current", turn: 2 });
    expect(i.relation?.value).toBe("within");
  });

  it("explicit distance without relation means 'within'", () => {
    const i = run([{ target: cafe, anchor: aitu }, { distance: 300 }]);
    expect(i.relation?.value).toBe("within");
  });

  it("cancelling the distance turns 'within' back into 'near'", () => {
    const i = run([{ target: cafe, anchor: aitu, distance: 300, relation: "within" }, { distance: null }]);
    expect(i.distance).toBeNull();
    expect(i.relation?.value).toBe("near");
  });

  it("changing only the target keeps the anchor and radius from context", () => {
    const i = run([{ target: cafe, anchor: aitu, distance: 500, relation: "within" }, { target: library }]);
    expect(i.target?.value.category).toBe("library");
    expect(i.anchor?.value.id).toBe("aitu");
    expect(i.distance?.value).toBe(500);
  });

  it("new target AND new anchor start a new topic (radius is dropped)", () => {
    const i = run([{ target: cafe, anchor: aitu, distance: 500, relation: "within" }, { target: library, anchor: bayterek }]);
    expect(i.distance).toBeNull();
    expect(i.relation).toEqual({ value: "near", source: "default", turn: 2 });
  });

  it("reset clears the context", () => {
    const i = run([{ target: cafe, anchor: aitu }, { reset: true }]);
    expect(i.target).toBeNull();
    expect(i.anchor).toBeNull();
  });

  it("an answer to a clarifying question is marked source=clarification", () => {
    const i = run([{ target: cafe }, { anchor: aitu }], (n) => (n === 1 ? "anchor" : null));
    expect(i.anchor?.source).toBe("clarification");
  });

  it("leaving 'nearest' drops its limit", () => {
    const i = run([{ target: cafe, anchor: aitu, relation: "nearest", limit: 3 }, { relation: "within", distance: 800 }]);
    expect(i.limit).toBeNull();
  });
});

describe("findGap — clarify or execute", () => {
  it.each<[string, ParsedTurn, SpatialIntent, string | null]>([
    ["ambiguous anchor first", { anchorCandidates: [aitu, bayterek] }, run([{ target: cafe }]), "anchor:ambiguous"],
    ["unknown anchor", { unknownAnchor: "сад" }, run([{ target: cafe }]), "anchor:unknown"],
    ["missing target", {}, run([{ anchor: aitu }]), "target:missing"],
    ["missing anchor", {}, run([{ target: cafe }]), "anchor:missing"],
    ["complete intent", {}, run([{ target: cafe, anchor: aitu }]), null],
  ])("%s", (_name, parsed, intent, expected) => {
    const gap = findGap(intent, parsed);
    expect(gap ? `${gap.slot}:${gap.reason}` : null).toBe(expected);
  });
});

describe("toGeoQuery", () => {
  it("compiles 'within' into an exact radius", () => {
    expect(toGeoQuery(run([{ target: cafe, anchor: aitu, distance: 500, relation: "within" }]))).toEqual({
      latitude: 51.09,
      longitude: 71.41,
      radius_m: 500,
      limit: 20,
      category: "cafe",
    });
  });
  it("'nearest' uses a default radius and a small limit", () => {
    const q = toGeoQuery(run([{ target: cafe, anchor: aitu, relation: "nearest" }]));
    expect(q).toMatchObject({ radius_m: 3000, limit: 5 });
  });
  it("is null until target and anchor are known", () => {
    expect(toGeoQuery(run([{ target: cafe }]))).toBeNull();
  });
});

describe("diffIntent", () => {
  it("reports added / changed / kept slots", () => {
    const a = run([{ target: cafe, anchor: aitu }]);
    const b = applyTurn(a, { distance: 500, relation: "within" }, { turn: 2 });
    const diff = Object.fromEntries(diffIntent(a, b).map((d) => [d.slot, d.change]));
    expect(diff).toEqual({ target: "kept", anchor: "kept", relation: "changed", distance: "added", limit: "kept" });
  });
});
