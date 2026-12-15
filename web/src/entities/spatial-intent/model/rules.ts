import type {
  Clarification,
  Constraint,
  ConstraintSource,
  DialogContext,
  GeoQuery,
  ParsedTurn,
  Slot,
  SpatialIntent,
} from "./types";
import { SLOTS } from "./types";

/**
 * Update rules for the spatial intent across dialog turns (thesis: "правила
 * обновления представления при добавлении, изменении и отмене условий").
 * Pure functions: identical input → identical output, no I/O — they are shared by
 * the client and the (mock) interpreter and are covered by table tests.
 */

export const DEFAULT_NEAR_RADIUS_M = 1000;
export const DEFAULT_NEAREST_RADIUS_M = 3000;
export const DEFAULT_NEAREST_LIMIT = 5;
export const DEFAULT_LIMIT = 20;
export const MAX_RADIUS_M = 50_000;

export const EMPTY_INTENT: SpatialIntent = {
  version: 0,
  turn: 0,
  target: null,
  anchor: null,
  relation: null,
  distance: null,
  limit: null,
};

export function newDialogContext(dialogId: string): DialogContext {
  return { dialogId, turn: 0, intent: EMPTY_INTENT, pendingSlot: null };
}

/** A message that names both a new target and a new anchor starts a new search. */
export function isNewTopic(prev: SpatialIntent, parsed: ParsedTurn): boolean {
  if (parsed.reset) return true;
  if (!prev.target || !prev.anchor || !parsed.target || !parsed.anchor) return false;
  return (
    parsed.target.category !== prev.target.value.category &&
    parsed.anchor.id !== prev.anchor.value.id
  );
}

const inherit = <T>(c: Constraint<T> | null): Constraint<T> | null =>
  c && { ...c, source: c.source === "default" ? "default" : "dialog" };

export function applyTurn(
  prev: SpatialIntent,
  parsed: ParsedTurn,
  { turn, answering = null }: { turn: number; answering?: Slot | null },
): SpatialIntent {
  const base = isNewTopic(prev, parsed) ? EMPTY_INTENT : prev;
  const sourceFor = (slot: Slot): ConstraintSource => (answering === slot ? "clarification" : "current");

  const merge = <K extends Slot>(slot: K): SpatialIntent[K] => {
    const said = parsed[slot];
    if (said === undefined) return inherit(base[slot] as Constraint<unknown> | null) as SpatialIntent[K];
    if (said === null) return null;
    return { value: said, source: sourceFor(slot), turn } as SpatialIntent[K];
  };

  const next: SpatialIntent = {
    version: prev.version + 1,
    turn,
    target: merge("target"),
    anchor: merge("anchor"),
    relation: merge("relation"),
    distance: merge("distance"),
    limit: merge("limit"),
  };

  // Cancelling the distance turns "within N" back into plain "near".
  if (parsed.distance === null && next.relation?.value === "within")
    next.relation = { value: "near", source: "current", turn };
  // A new explicit distance without a relation means "within".
  if (parsed.distance && parsed.relation === undefined && next.relation?.value !== "nearest")
    next.relation = { value: "within", source: "current", turn };
  // Leaving "nearest" drops its result-count limit.
  if (parsed.relation && parsed.relation !== "nearest" && parsed.limit === undefined)
    next.limit = null;
  // Enough to search but no relation yet → assume "near".
  if (!next.relation && next.target && next.anchor)
    next.relation = { value: "near", source: "default", turn };

  return next;
}

/**
 * Decide whether the intent can be executed or which single parameter must be
 * clarified first (thesis: "выбор между исполняемым запросом и адресным уточнением").
 * Returns the slot + reason; wording is produced by the interpreter.
 */
export function findGap(
  intent: SpatialIntent,
  parsed: ParsedTurn,
): Pick<Clarification, "slot" | "reason"> | null {
  if (parsed.anchorCandidates && parsed.anchorCandidates.length > 1)
    return { slot: "anchor", reason: "ambiguous" };
  if (parsed.unknownAnchor && parsed.anchor === undefined) return { slot: "anchor", reason: "unknown" };
  if (!intent.target) return { slot: "target", reason: "missing" };
  if (!intent.anchor) return { slot: "anchor", reason: "missing" };
  return null;
}

export function toGeoQuery(intent: SpatialIntent): GeoQuery | null {
  if (!intent.target || !intent.anchor) return null;
  const relation = intent.relation?.value ?? "near";
  const distance = intent.distance?.value;
  const radius =
    relation === "nearest"
      ? distance ?? DEFAULT_NEAREST_RADIUS_M
      : relation === "within"
        ? distance ?? DEFAULT_NEAR_RADIUS_M
        : distance ?? DEFAULT_NEAR_RADIUS_M;
  const limit =
    intent.limit?.value ?? (relation === "nearest" ? DEFAULT_NEAREST_LIMIT : DEFAULT_LIMIT);
  const { category, tags } = intent.target.value;
  return {
    latitude: intent.anchor.value.latitude,
    longitude: intent.anchor.value.longitude,
    radius_m: Math.min(MAX_RADIUS_M, Math.max(1, Math.round(radius))),
    limit: Math.min(100, Math.max(1, limit)),
    ...(category ? { category } : {}),
    ...(tags.length ? { tag: tags } : {}),
  };
}

export type SlotChange = "added" | "changed" | "removed" | "kept";

export interface SlotDiff {
  slot: Slot;
  change: SlotChange;
  before: Constraint<unknown> | null;
  after: Constraint<unknown> | null;
}

const sameValue = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Per-slot difference between two intent versions (for the inspector). */
export function diffIntent(prev: SpatialIntent | null, next: SpatialIntent): SlotDiff[] {
  return SLOTS.map((slot) => {
    const before = (prev?.[slot] ?? null) as Constraint<unknown> | null;
    const after = next[slot] as Constraint<unknown> | null;
    const change: SlotChange =
      !before && after
        ? "added"
        : before && !after
          ? "removed"
          : before && after && !sameValue(before.value, after.value)
            ? "changed"
            : "kept";
    return { slot, change, before, after };
  });
}

/** Dialog context after the interpreter answered (used by chat replays and experiment runs). */
export function advanceContext(ctx: DialogContext, result: { intent: SpatialIntent; kind: string; clarification?: Clarification }): DialogContext {
  return {
    ...ctx,
    turn: ctx.turn + 1,
    intent: result.intent,
    pendingSlot: result.kind === "clarification" && result.clarification ? result.clarification.slot : null,
  };
}
