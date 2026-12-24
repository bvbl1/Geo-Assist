import { advanceContext, newDialogContext, type Relation, type Slot } from "@/entities/spatial-intent";
import type { CategoryCode } from "@/shared/api";
import { interpret } from "../nl/interpreter";
import { GAZETTEER } from "../nl/gazetteer";
import { mulberry32 } from "./persist";

/**
 * Interpreter query log — the data-intensive dataset of Assignment 2.
 *
 * Every record is a real message passed through the rule-based interpreter
 * (`interpret`) inside a multi-turn dialog, so kinds, clarifications and intents
 * are what the prototype actually produces, not random labels. Generation is
 * deterministic (seeded PRNG) so that "before" and "after" measurements see the
 * same data. Not persisted: 5,000+ records are regenerated on demand (~50 ms).
 */
export interface QueryLogRecordDto {
  id: string;
  at: string;
  dialogId: string;
  turn: number;
  userId: string;
  channel: "telegram" | "web" | "experiment";
  message: string;
  kind: "query" | "clarification" | "unsupported";
  relation: Relation | null;
  category: CategoryCode | null;
  anchorId: string | null;
  anchorName: string | null;
  anchorLat: number | null;
  anchorLon: number | null;
  radiusM: number | null;
  limit: number | null;
  clarificationSlot: Slot | null;
  processingMs: number;
  resultCount: number | null;
}

const CATS: { code: CategoryCode; words: string[] }[] = [
  { code: "cafe", words: ["кафе", "кофейню", "кофейни"] },
  { code: "park", words: ["парк", "парки", "сквер"] },
  { code: "library", words: ["библиотеку", "библиотеки"] },
  { code: "coworking", words: ["коворкинг", "коворкинги"] },
  { code: "attraction", words: ["достопримечательности", "музей", "памятники"] },
];
const DISTANCES = [200, 300, 500, 700, 800, 1000, 1500, 2000, 3000];
const CHANNELS: QueryLogRecordDto["channel"][] = ["telegram", "telegram", "telegram", "web", "experiment"];
const UNSUPPORTED = ["какая завтра погода", "сколько стоит такси", "привет", "расскажи анекдот", "курс доллара"];

export function generateQueryLog(size = 5000, seed = 2026): QueryLogRecordDto[] {
  const rnd = mulberry32(seed);
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)]!;
  const anchorWord = () => {
    const g = pick(GAZETTEER);
    return { g, alias: g.aliases[0]! };
  };

  const firstMessage = () => {
    const c = pick(CATS);
    const w = pick(c.words);
    const { alias } = anchorWord();
    const r = rnd();
    if (r < 0.28) return `${w} рядом с ${alias}`;
    if (r < 0.5) return `${w} в пределах ${pick(DISTANCES)} м от ${alias}`;
    if (r < 0.64) return `ближайшие ${2 + Math.floor(rnd() * 6)} ${w} к ${alias}`;
    if (r < 0.74) return `тихие ${w} возле ${alias} с wifi`;
    if (r < 0.84) return `найди ${w}`; // anchor missing → clarification
    if (r < 0.9) return `${w} рядом с университетом`; // ambiguous anchor
    if (r < 0.95) return `что-нибудь рядом с ${alias}`; // target missing
    return pick(UNSUPPORTED);
  };

  const followUp = (pending: Slot | null) => {
    if (pending === "anchor") return anchorWord().alias;
    if (pending === "target") return pick(pick(CATS).words);
    const r = rnd();
    if (r < 0.35) return `а в пределах ${pick(DISTANCES)} м?`;
    if (r < 0.6) return "а с wifi?";
    if (r < 0.85) return `а рядом с ${anchorWord().alias}?`;
    return `покажи ${3 + Math.floor(rnd() * 8)}`;
  };

  const records: QueryLogRecordDto[] = [];
  const start = Date.parse("2026-09-01T06:00:00Z");
  const span = Date.parse("2026-12-15T18:00:00Z") - start;
  let dialog = 0;
  while (records.length < size) {
    dialog++;
    const dialogId = `dlg-${String(dialog).padStart(5, "0")}`;
    const userId = `user-${String(1 + Math.floor(rnd() * 240)).padStart(3, "0")}`;
    const channel = pick(CHANNELS);
    let ctx = newDialogContext(dialogId);
    let t = start + Math.floor(rnd() * span);
    const turns = 1 + Math.floor(rnd() * 4);
    for (let turn = 1; turn <= turns && records.length < size; turn++) {
      const message = turn === 1 ? firstMessage() : followUp(ctx.pendingSlot);
      const res = interpret({ message, context: ctx });
      const intent = res.intent;
      const anchor = res.kind === "query" ? intent.anchor?.value ?? null : null;
      records.push({
        id: `q-${String(records.length + 1).padStart(5, "0")}`,
        at: new Date(t).toISOString(),
        dialogId,
        turn,
        userId,
        channel,
        message,
        kind: res.kind,
        relation: intent.relation?.value ?? null,
        category: intent.target?.value.category ?? null,
        anchorId: anchor?.id ?? null,
        anchorName: anchor?.name ?? null,
        anchorLat: anchor?.latitude ?? null,
        anchorLon: anchor?.longitude ?? null,
        radiusM: res.kind === "query" ? res.query.radius_m : null,
        limit: res.kind === "query" ? res.query.limit : null,
        clarificationSlot: res.kind === "clarification" ? res.clarification.slot : null,
        processingMs: Math.round(25 + message.length * 1.4 + rnd() * 70 + (rnd() < 0.04 ? 200 + rnd() * 600 : 0)),
        resultCount: res.kind === "query" ? Math.floor(rnd() * 21) : null,
      });
      ctx = advanceContext(ctx, { intent: res.intent, kind: res.kind, clarification: res.kind === "clarification" ? res.clarification : undefined });
      t += 15_000 + Math.floor(rnd() * 120_000);
    }
  }
  return records.sort((a, b) => b.at.localeCompare(a.at));
}

let cache: { size: number; data: QueryLogRecordDto[] } | null = null;

export function queryLog(size: number) {
  if (!cache || cache.size !== size) cache = { size, data: generateQueryLog(size) };
  return cache.data;
}
