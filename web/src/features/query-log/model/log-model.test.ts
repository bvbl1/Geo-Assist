import { describe, expect, it } from "vitest";
import { computeStats, filterRecords, indexDialogs, nextSort, prepare, sortRecords } from "./log-model";
import { EMPTY_FILTERS, type QueryLogRecord } from "./types";

const rec = (id: string, over: Partial<QueryLogRecord> = {}): QueryLogRecord => ({
  id,
  at: "2026-10-01T10:00:00Z",
  dialogId: "dlg-1",
  turn: 1,
  userId: "user-001",
  channel: "telegram",
  message: "кафе рядом с aitu",
  kind: "query",
  relation: "near",
  category: "cafe",
  anchorId: "aitu",
  anchorName: "Astana IT University",
  anchorLat: 51.09,
  anchorLon: 71.41,
  radiusM: 1000,
  limit: 20,
  clarificationSlot: null,
  processingMs: 80,
  resultCount: 5,
  ...over,
});

const data = prepare([
  rec("a"),
  rec("b", { dialogId: "dlg-2", message: "парки возле Байтерека", category: "park", anchorName: "Байтерек", processingMs: 300, at: "2026-10-02T10:00:00Z" }),
  rec("c", { dialogId: "dlg-1", turn: 2, message: "а с wifi?", kind: "clarification", relation: null, processingMs: 40, at: "2026-09-30T10:00:00Z" }),
]);

describe("query-log model", () => {
  it("returns the same array when no filter is active (keeps memoized children stable)", () => {
    expect(filterRecords(data, EMPTY_FILTERS)).toBe(data);
  });

  it("filters by search (case-insensitive, message/anchor/dialog) and by columns", () => {
    expect(filterRecords(data, { ...EMPTY_FILTERS, search: "БАЙТЕРЕК" }).map((r) => r.id)).toEqual(["b"]);
    expect(filterRecords(data, { ...EMPTY_FILTERS, search: "dlg-1" }).map((r) => r.id)).toEqual(["a", "c"]);
    expect(filterRecords(data, { ...EMPTY_FILTERS, kind: "clarification" }).map((r) => r.id)).toEqual(["c"]);
  });

  it("sorts without mutating the input", () => {
    const sorted = sortRecords(data, { key: "processingMs", dir: "desc" });
    expect(sorted.map((r) => r.id)).toEqual(["b", "a", "c"]);
    expect(data.map((r) => r.id)).toEqual(["a", "b", "c"]);
    expect(sortRecords(data, { key: "at", dir: "asc" }).map((r) => r.id)).toEqual(["c", "a", "b"]);
  });

  it("toggles sort direction on the same column", () => {
    expect(nextSort({ key: "at", dir: "desc" }, "at")).toEqual({ key: "at", dir: "asc" });
    expect(nextSort({ key: "at", dir: "desc" }, "category")).toEqual({ key: "category", dir: "asc" });
  });

  it("indexes dialogs in turn order", () => {
    const idx = indexDialogs(data);
    expect(idx.get("dlg-1")!.map((r) => r.turn)).toEqual([1, 2]);
    expect(idx.get("dlg-2")).toHaveLength(1);
  });

  it("computes aggregates in one pass", () => {
    const s = computeStats(data);
    expect(s).toMatchObject({ total: 3, dialogs: 2, queries: 2, clarifications: 1, p50: 80, p95: 300 });
    expect(s.bins.reduce((a, b) => a + b.count, 0)).toBe(3);
    expect(s.bins.find((b) => b.bucket === "200–400")!.count).toBe(1);
  });
});
