import {
  applyTurn,
  describeIntent,
  findGap,
  toGeoQuery,
  type Clarification,
  type InterpretInput,
  type InterpretOutcome,
  type ParsedTurn,
} from "@/entities/spatial-intent";
import { GAZETTEER, SUGGESTED_ANCHORS, byId } from "./gazetteer";
import { parseMessage, targetLabel } from "./parser";

const CATEGORY_OPTIONS = [
  { label: "Кафе", reply: "кафе" },
  { label: "Парки", reply: "парки" },
  { label: "Библиотеки", reply: "библиотеки" },
  { label: "Коворкинги", reply: "коворкинги" },
  { label: "Достопримечательности", reply: "достопримечательности" },
];

const anchorOptions = (ids: string[]) =>
  ids.map((id) => {
    const g = byId(id)!;
    return { label: g.name, reply: g.aliases[0]! };
  });

function clarify(gap: Pick<Clarification, "slot" | "reason">, parsed: ParsedTurn): Clarification {
  if (gap.slot === "target")
    return { ...gap, question: "Что именно искать?", options: CATEGORY_OPTIONS };
  if (gap.reason === "ambiguous")
    return {
      ...gap,
      question: "Уточните, какой объект вы имеете в виду:",
      options: (parsed.anchorCandidates ?? []).map((c) => ({ label: c.name, reply: byId(c.id)!.aliases[0]! })),
    };
  if (gap.reason === "unknown")
    return {
      ...gap,
      question: `Не нашёл ориентир «${parsed.unknownAnchor}». Выберите известный объект:`,
      options: anchorOptions(SUGGESTED_ANCHORS),
    };
  return { ...gap, question: "Рядом с каким местом искать?", options: anchorOptions(SUGGESTED_ANCHORS) };
}

/**
 * Rule-based NL interpreter (mock backend for `POST /nl/interpret`).
 * parse message → merge with dialog context (applyTurn) → find the first gap →
 * either ask one targeted question or compile an executable geo query.
 */
export function interpret({ message, context }: InterpretInput): InterpretOutcome {
  const { parsed, tagsOnly, recognised } = parseMessage(message);
  const prev = context.intent;
  if (!recognised)
    return {
      kind: "unsupported",
      intent: prev,
      reason:
        "Не удалось распознать пространственный запрос. Пример: «кафе рядом с AITU в пределах 500 м».",
    };

  // "а с wifi?" — refine the previous target instead of replacing it.
  if (tagsOnly && parsed.target === undefined) {
    const category = prev.target?.value.category;
    const tags = Array.from(new Set([...(prev.target?.value.tags ?? []), ...tagsOnly]));
    parsed.target = { category, tags, label: targetLabel(category, tags) };
  }

  const turn = context.turn + 1;
  const intent = applyTurn(prev, parsed, { turn, answering: context.pendingSlot });
  const gap = findGap(intent, parsed);
  if (gap) return { kind: "clarification", intent, clarification: clarify(gap, parsed) };

  const query = toGeoQuery(intent)!;
  return {
    kind: "query",
    intent,
    query,
    explanation: `Ищу: ${describeIntent(intent)} (радиус ${query.radius_m} м, не более ${query.limit}).`,
  };
}

export const KNOWN_ANCHORS = GAZETTEER.map((g) => g.name);
