import { baseApi, type Envelope } from "@/shared/api";

export type Period = "7d" | "30d" | "all";

export interface AnalyticsSummary {
  period: Period;
  selectedSuiteId: string | null;
  suites: { id: string; name: string }[];
  generatedAt: string;
  kpis: {
    taskSuccessRate: number | null;
    lastRunLabel: string | null;
    executedShare: number | null;
    clarificationsPerDialog: number | null;
    medianLatencyMs: number | null;
    dialogs: number;
    turns: number;
  };
  turnsByDay: { date: string; query: number; clarification: number; unsupported: number }[];
  relations: { relation: string; value: number }[];
  categories: { category: string; value: number }[];
  anchors: { name: string; value: number }[];
  latency: { bucket: string; count: number }[];
  accuracyByRun: { runId: string; label: string; date: string; accuracy: number; clarificationsPerCase: number; avgLatencyMs: number }[];
}

export const analyticsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getSummary: build.query<AnalyticsSummary, { period: Period; suiteId?: string }>({
      query: ({ period, suiteId }) => ({ path: "/research/analytics/summary", query: { period, suiteId } }),
      transformResponse: (r: Envelope<AnalyticsSummary>) => r.data,
      // Invalidated by the app layer when an experiment run finishes.
      providesTags: ["Analytics"],
    }),
  }),
});

export const { useGetSummaryQuery } = analyticsApi;
