import type { CategoryCode, PlaceQuery } from "@/entities/place";

/**
 * Spatial intent — the explicit, structured representation of what the user is
 * looking for (thesis: "модель представления пространственного намерения").
 * Every constraint remembers where it came from, so the dialog can be explained
 * and constraints can be updated/cancelled by later messages.
 */
export type Relation = "near" | "within" | "nearest";

export type ConstraintSource =
  | "current" // stated in the current message
  | "dialog" // inherited from earlier turns
  | "clarification" // answer to a clarifying question
  | "default"; // filled in by the system

export interface Constraint<T> {
  value: T;
  source: ConstraintSource;
  /** Turn number where the value was last set. */
  turn: number;
}

export interface TargetSpec {
  category?: CategoryCode;
  tags: string[];
  /** Human label, e.g. "кафе с wifi". */
  label: string;
}

export interface AnchorSpec {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
}

export interface SpatialIntent {
  version: number;
  turn: number;
  target: Constraint<TargetSpec> | null;
  anchor: Constraint<AnchorSpec> | null;
  relation: Constraint<Relation> | null;
  /** Metres. */
  distance: Constraint<number> | null;
  limit: Constraint<number> | null;
}

export type Slot = "target" | "anchor" | "relation" | "distance" | "limit";
export const SLOTS: readonly Slot[] = ["target", "anchor", "relation", "distance", "limit"];

/**
 * What one message says, before it is merged with the dialog.
 * `undefined` = not mentioned, `null` = explicitly cancelled.
 */
export interface ParsedTurn {
  target?: TargetSpec | null;
  anchor?: AnchorSpec | null;
  relation?: Relation | null;
  distance?: number | null;
  limit?: number | null;
  /** "новый поиск", "сначала" — drop the whole context. */
  reset?: boolean;
  /** Several gazetteer entries match ("университет"). */
  anchorCandidates?: AnchorSpec[];
  /** A reference object was mentioned but is not in the gazetteer. */
  unknownAnchor?: string;
}

export interface ClarificationOption {
  label: string;
  /** Text that is sent as the user's reply when the option is chosen. */
  reply: string;
}

export interface Clarification {
  slot: Slot;
  reason: "missing" | "ambiguous" | "unknown";
  question: string;
  options: ClarificationOption[];
}

export type GeoQuery = Required<Pick<PlaceQuery, "latitude" | "longitude" | "radius_m" | "limit">> &
  Pick<PlaceQuery, "category" | "tag">;

interface ResultBase {
  intent: SpatialIntent;
  /** Server-side processing time, ms. */
  processingMs: number;
}

export type InterpretResult =
  | (ResultBase & { kind: "query"; query: GeoQuery; explanation: string })
  | (ResultBase & { kind: "clarification"; clarification: Clarification })
  | (ResultBase & { kind: "unsupported"; reason: string });

/** Result without timing (what the interpretation logic itself produces). */
export type InterpretOutcome = InterpretResult extends infer R
  ? R extends InterpretResult
    ? Omit<R, "processingMs">
    : never
  : never;

/** Dialog state the client sends with each message (the server is stateless). */
export interface DialogContext {
  dialogId: string;
  turn: number;
  intent: SpatialIntent;
  pendingSlot: Slot | null;
}

export interface InterpretInput {
  message: string;
  context: DialogContext;
  source?: "chat" | "experiment";
}

/**
 * Port for the NL → spatial query method. Today it is implemented over HTTP and
 * answered by the rule-based mock; the thesis method will be another implementation.
 */
export interface NlInterpreter {
  interpret(input: InterpretInput, signal?: AbortSignal): Promise<InterpretResult>;
}
