import type { Relation, Slot } from "@/entities/spatial-intent";
import type { CategoryCode } from "@/shared/api";
import { GAZETTEER } from "../nl/gazetteer";
import { mulberry32, persisted } from "./persist";

/**
 * Research backend storage: experiment suites/cases/runs and the interpreter log.
 * DTOs are declared here independently of the frontend feature types — like a real
 * backend, the mock only shares the wire contract (see doc/frontend/api-contract.md).
 */
export interface ExpectedOutcomeDto {
  kind: "query" | "clarification";
  category?: CategoryCode;
  anchorId?: string;
  relation?: Relation;
  distance?: number;
  limit?: number;
  clarifySlot?: Slot;
}

export interface CaseResultDto {
  caseId: string;
  passed: boolean;
  actualKind: string;
  actualSummary: string;
  mismatches: string[];
  clarifications: number;
  latencyMs: number;
}

export interface CaseDto {
  id: string;
  suiteId: string;
  title: string;
  messages: string[];
  expected: ExpectedOutcomeDto;
  status: "draft" | "ready" | "passed" | "failed";
  tags: string[];
  lastResult: CaseResultDto | null;
  createdAt: string;
  updatedAt: string;
}

export interface SuiteDto {
  id: string;
  name: string;
  description: string;
  createdAt: string;
}

export interface RunDto {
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
  results: CaseResultDto[];
}

export interface NlLogEntry {
  id: string;
  at: string;
  dialogId: string;
  source: "chat" | "experiment";
  kind: "query" | "clarification" | "unsupported";
  relation: Relation | null;
  category: CategoryCode | null;
  anchorId: string | null;
  clarification: string | null;
  processingMs: number;
}

type CaseSeed = [title: string, messages: string[], expected: ExpectedOutcomeDto, tags: string[]];

const BASELINE: CaseSeed[] = [
  ["Простой запрос", ["кафе рядом с AITU"], { kind: "query", category: "cafe", anchorId: "aitu", relation: "near" }, ["near"]],
  ["Уточнение радиуса", ["кафе рядом с AITU", "а теперь в пределах 500 м"], { kind: "query", category: "cafe", anchorId: "aitu", relation: "within", distance: 500 }, ["within", "context"]],
  ["Ориентир без предлога «рядом»", ["библиотеки у Байтерека"], { kind: "query", category: "library", anchorId: "bayterek", relation: "near" }, ["near"]],
  ["Ближайшие N", ["покажи 3 ближайших коворкинга к EXPO"], { kind: "query", category: "coworking", anchorId: "expo", relation: "nearest", limit: 3 }, ["nearest"]],
  ["Нет ориентира", ["найди кафе"], { kind: "clarification", clarifySlot: "anchor" }, ["clarification"]],
  ["Неоднозначный ориентир", ["кафе рядом с университетом"], { kind: "clarification", clarifySlot: "anchor" }, ["clarification", "ambiguity"]],
  ["Ответ на уточнение", ["кафе рядом с университетом", "AITU"], { kind: "query", category: "cafe", anchorId: "aitu" }, ["clarification", "context"]],
  ["Радиус в километрах", ["парки возле Хан Шатыра в радиусе 2 км"], { kind: "query", category: "park", anchorId: "khan-shatyr", relation: "within", distance: 2000 }, ["within"]],
  ["Отмена ограничения", ["кафе рядом с AITU в пределах 300 м", "без ограничения по расстоянию"], { kind: "query", category: "cafe", anchorId: "aitu", relation: "near" }, ["context", "cancel"]],
  ["Смена цели, ориентир из контекста", ["кафе рядом с AITU", "а библиотеки?"], { kind: "query", category: "library", anchorId: "aitu", relation: "near" }, ["context"]],
  ["Новая тема сбрасывает радиус", ["кафе рядом с AITU в пределах 500 м", "библиотеки у Байтерека"], { kind: "query", category: "library", anchorId: "bayterek", relation: "near" }, ["context", "reset"]],
  ["Теги цели", ["тихие кафе с wifi рядом с Акордой"], { kind: "query", category: "cafe", anchorId: "akorda", relation: "near" }, ["tags"]],
  ["Добавление тега", ["кафе рядом с AITU", "а с wifi?"], { kind: "query", category: "cafe", anchorId: "aitu" }, ["tags", "context"]],
  ["Неизвестный ориентир", ["достопримечательности рядом с ботаническим садом"], { kind: "clarification", clarifySlot: "anchor" }, ["clarification", "unknown"]],
  ["Нет цели", ["что есть рядом со мной"], { kind: "clarification", clarifySlot: "target" }, ["clarification"]],
  ["Ближайший один", ["ближайшее кафе к вокзалу"], { kind: "query", category: "cafe", anchorId: "nurly-zhol", relation: "nearest", limit: 1 }, ["nearest"]],
  ["Глагол вместо категории", ["где поработать недалеко от Mega Silk Way"], { kind: "query", category: "coworking", anchorId: "mega", relation: "near" }, ["near"]],
  ["Время пешком вместо расстояния", ["кофейни в 10 минутах ходьбы от Байтерека"], { kind: "query", category: "cafe", anchorId: "bayterek", relation: "within", distance: 800 }, ["within", "hard"]],
  ["Отношение «между»", ["музеи между Байтереком и Акордой"], { kind: "clarification", clarifySlot: "anchor" }, ["hard"]],
];

const TYPOS: CaseSeed[] = [
  ["Опечатка в категории", ["кофэ рядом с AITU"], { kind: "query", category: "cafe", anchorId: "aitu" }, ["typo"]],
  ["Латиница", ["cafe near AITU"], { kind: "query", category: "cafe", anchorId: "aitu" }, ["typo", "en"]],
  ["Казахский запрос", ["AITU жанындағы кафе"], { kind: "query", category: "cafe", anchorId: "aitu" }, ["kk"]],
];

const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString();

function seed() {
  const now = Date.now();
  const suites: SuiteDto[] = [
    { id: "suite-baseline", name: "Baseline v1 — диалоговые запросы", description: "Основной набор: отношения near/within/nearest, контекст диалога, уточнения. Используется для сравнения версий интерпретатора.", createdAt: iso(now - 20 * DAY) },
    { id: "suite-typos", name: "Устойчивость: опечатки и языки", description: "Черновые кейсы для следующей версии метода (опечатки, латиница, казахский язык).", createdAt: iso(now - 6 * DAY) },
  ];
  const toCases = (suiteId: string, seeds: CaseSeed[], status: CaseDto["status"]) =>
    seeds.map(([title, messages, expected, tags], i): CaseDto => ({
      id: `${suiteId}-c${i + 1}`,
      suiteId,
      title,
      messages,
      expected,
      tags,
      status,
      lastResult: null,
      createdAt: iso(now - 19 * DAY + i * 60_000),
      updatedAt: iso(now - 19 * DAY + i * 60_000),
    }));
  const cases = [...toCases("suite-baseline", BASELINE, "ready"), ...toCases("suite-typos", TYPOS, "draft")];

  // Historical runs of earlier interpreter versions (for the accuracy trend chart).
  const rnd = mulberry32(42);
  const baseline = cases.filter((c) => c.suiteId === "suite-baseline");
  const history: [label: string, daysAgo: number, failing: number[]][] = [
    ["rules v0.1", 12, [1, 3, 6, 8, 9, 10, 12, 15, 17, 18]],
    ["rules v0.2", 8, [3, 8, 10, 12, 17, 18]],
    ["rules v0.3", 3, [10, 17, 18]],
  ];
  const runs: RunDto[] = history.map(([label, daysAgo, failing], k) => {
    const results = baseline.map((c, i): CaseResultDto => {
      const passed = !failing.includes(i);
      return {
        caseId: c.id,
        passed,
        actualKind: passed ? c.expected.kind : "query",
        actualSummary: passed ? "совпадает с ожидаемым" : "расхождение (историческая версия)",
        mismatches: passed ? [] : ["relation"],
        clarifications: c.expected.kind === "clarification" || c.messages.length > 1 ? 1 : 0,
        latencyMs: Math.round(90 + rnd() * 160 - k * 15),
      };
    });
    const started = now - daysAgo * DAY;
    return {
      id: `run-seed-${k + 1}`,
      suiteId: "suite-baseline",
      label,
      interpreter: label,
      startedAt: iso(started),
      finishedAt: iso(started + 9_000),
      total: results.length,
      passed: results.filter((r) => r.passed).length,
      clarifications: results.reduce((s, r) => s + r.clarifications, 0),
      avgLatencyMs: Math.round(results.reduce((s, r) => s + r.latencyMs, 0) / results.length),
      results,
    };
  });

  // Interpreter log of earlier chat sessions.
  const relations: Relation[] = ["near", "near", "near", "within", "within", "nearest"];
  const categories: CategoryCode[] = ["cafe", "cafe", "coworking", "library", "park", "attraction"];
  const anchors = GAZETTEER.map((g) => g.id);
  const log: NlLogEntry[] = [];
  for (let i = 0; i < 180; i++) {
    const r = rnd();
    const kind: NlLogEntry["kind"] = r < 0.7 ? "query" : r < 0.93 ? "clarification" : "unsupported";
    const at = now - Math.floor(rnd() * 14 * DAY);
    log.push({
      id: `log-seed-${i}`,
      at: iso(at),
      dialogId: `dlg-seed-${Math.floor(i / 3)}`,
      source: "chat",
      kind,
      relation: kind === "unsupported" ? null : relations[Math.floor(rnd() * relations.length)]!,
      category: kind === "unsupported" ? null : categories[Math.floor(rnd() * categories.length)]!,
      anchorId: kind === "query" ? anchors[Math.floor(rnd() * rnd() * anchors.length)]! : null,
      clarification: kind === "clarification" ? (rnd() < 0.6 ? "anchor:missing" : "anchor:ambiguous") : null,
      processingMs: Math.round(35 + rnd() * rnd() * 380),
    });
  }
  log.sort((a, b) => a.at.localeCompare(b.at));
  return { suites, cases, runs, log };
}

export const researchDb = persisted("research.v1", seed);

/* ---------- Analytics (computed on the "server") ---------- */

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

export function analyticsSummary(period: "7d" | "30d" | "all", suiteId?: string) {
  const db = researchDb.get();
  const now = Date.now();
  const from = period === "all" ? 0 : now - (period === "7d" ? 7 : 30) * DAY;
  const log = db.log.filter((e) => Date.parse(e.at) >= from && e.source === "chat");
  // Accuracy trend is per suite (default: suite of the most recent run).
  const latestRun = [...db.runs].sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
  const selectedSuiteId = suiteId ?? latestRun?.suiteId ?? null;
  const runs = db.runs
    .filter((r) => r.suiteId === selectedSuiteId && Date.parse(r.startedAt) >= from)
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const lastRun = runs.at(-1) ?? null;
  const dialogs = new Set(log.map((e) => e.dialogId));
  const count = <K extends string>(keys: (K | null)[]) => {
    const m = new Map<K, number>();
    keys.forEach((k) => k && m.set(k, (m.get(k) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };

  const days = period === "7d" ? 7 : period === "30d" ? 30 : 14;
  const byDay = Array.from({ length: days }, (_, i) => {
    const d = new Date(now - (days - 1 - i) * DAY);
    const key = d.toISOString().slice(0, 10);
    const items = log.filter((e) => e.at.startsWith(key));
    return {
      date: key,
      query: items.filter((e) => e.kind === "query").length,
      clarification: items.filter((e) => e.kind === "clarification").length,
      unsupported: items.filter((e) => e.kind === "unsupported").length,
    };
  });

  const buckets = [
    { bucket: "< 50 мс", min: 0, max: 50 },
    { bucket: "50–100", min: 50, max: 100 },
    { bucket: "100–200", min: 100, max: 200 },
    { bucket: "200–400", min: 200, max: 400 },
    { bucket: "> 400", min: 400, max: Infinity },
  ].map((b) => ({ bucket: b.bucket, count: log.filter((e) => e.processingMs >= b.min && e.processingMs < b.max).length }));

  return {
    period,
    selectedSuiteId,
    suites: db.suites.map((x) => ({ id: x.id, name: x.name })),
    generatedAt: new Date(now).toISOString(),
    kpis: {
      taskSuccessRate: lastRun ? lastRun.passed / lastRun.total : null,
      lastRunLabel: lastRun?.label ?? null,
      executedShare: log.length ? log.filter((e) => e.kind === "query").length / log.length : null,
      clarificationsPerDialog: dialogs.size ? log.filter((e) => e.kind === "clarification").length / dialogs.size : null,
      medianLatencyMs: median(log.map((e) => e.processingMs)),
      dialogs: dialogs.size,
      turns: log.length,
    },
    turnsByDay: byDay,
    relations: count(log.map((e) => e.relation)).map(([relation, value]) => ({ relation, value })),
    categories: count(log.map((e) => e.category)).map(([category, value]) => ({ category, value })),
    anchors: count(log.map((e) => e.anchorId))
      .slice(0, 6)
      .map(([id, value]) => ({ name: GAZETTEER.find((g) => g.id === id)?.name ?? id, value })),
    latency: buckets,
    accuracyByRun: runs.map((r) => ({
      runId: r.id,
      label: r.label,
      date: r.startedAt,
      accuracy: r.passed / r.total,
      clarificationsPerCase: r.clarifications / r.total,
      avgLatencyMs: r.avgLatencyMs,
    })),
  };
}
