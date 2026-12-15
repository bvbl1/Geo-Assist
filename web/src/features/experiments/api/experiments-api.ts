import { baseApi, type Envelope } from "@/shared/api";
import type { CaseDraft, CaseResult, Run, RunSummary, Suite, TestCase } from "../model/types";

const R = "/research";
const data = <T,>(r: Envelope<T>) => r.data;

export const experimentsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getSuites: build.query<Suite[], void>({
      query: () => `${R}/suites`,
      transformResponse: data<Suite[]>,
      providesTags: (res) => [{ type: "Suite", id: "LIST" }, ...(res ?? []).map((s) => ({ type: "Suite" as const, id: s.id }))],
    }),
    getSuite: build.query<Suite, string>({
      query: (id) => `${R}/suites/${id}`,
      transformResponse: data<Suite>,
      providesTags: (_r, _e, id) => [{ type: "Suite", id }],
    }),
    createSuite: build.mutation<Suite, { name: string; description: string }>({
      query: (body) => ({ path: `${R}/suites`, method: "POST", body }),
      transformResponse: data<Suite>,
      invalidatesTags: [{ type: "Suite", id: "LIST" }],
    }),
    deleteSuite: build.mutation<void, string>({
      query: (id) => ({ path: `${R}/suites/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "Suite", id: "LIST" }, "Analytics"],
    }),

    getCases: build.query<TestCase[], string>({
      query: (suiteId) => `${R}/suites/${suiteId}/cases`,
      transformResponse: data<TestCase[]>,
      providesTags: (_r, _e, suiteId) => [{ type: "Case", id: suiteId }],
    }),
    createCase: build.mutation<TestCase, { suiteId: string; draft: CaseDraft }>({
      query: ({ suiteId, draft }) => ({ path: `${R}/suites/${suiteId}/cases`, method: "POST", body: draft }),
      transformResponse: data<TestCase>,
      invalidatesTags: (_r, _e, { suiteId }) => [{ type: "Case", id: suiteId }, { type: "Suite", id: suiteId }, { type: "Suite", id: "LIST" }],
    }),
    updateCase: build.mutation<TestCase, { id: string; suiteId: string; patch: Partial<CaseDraft> }>({
      query: ({ id, patch }) => ({ path: `${R}/cases/${id}`, method: "PATCH", body: patch }),
      transformResponse: data<TestCase>,
      // Optimistic: the card moves to the new column immediately.
      async onQueryStarted({ id, suiteId, patch }, { dispatch, queryFulfilled }) {
        const undo = dispatch(
          experimentsApi.util.updateQueryData("getCases", suiteId, (cases) => {
            const c = cases.find((x) => x.id === id);
            if (c) Object.assign(c, patch);
          }),
        );
        queryFulfilled.catch(undo.undo);
      },
      invalidatesTags: (_r, _e, { suiteId }) => [{ type: "Case", id: suiteId }, { type: "Suite", id: suiteId }, { type: "Suite", id: "LIST" }],
    }),
    deleteCase: build.mutation<void, { id: string; suiteId: string }>({
      query: ({ id }) => ({ path: `${R}/cases/${id}`, method: "DELETE" }),
      invalidatesTags: (_r, _e, { suiteId }) => [{ type: "Case", id: suiteId }, { type: "Suite", id: suiteId }, { type: "Suite", id: "LIST" }],
    }),

    getRuns: build.query<RunSummary[], string>({
      query: (suiteId) => `${R}/suites/${suiteId}/runs`,
      transformResponse: data<RunSummary[]>,
      providesTags: (_r, _e, suiteId) => [{ type: "Run", id: suiteId }],
    }),
    getRun: build.query<Run, string>({
      query: (id) => `${R}/runs/${id}`,
      transformResponse: data<Run>,
    }),
    createRun: build.mutation<
      Run,
      { suiteId: string; label: string; interpreter: string; startedAt: string; finishedAt: string; results: CaseResult[] }
    >({
      query: (body) => ({ path: `${R}/runs`, method: "POST", body }),
      transformResponse: data<Run>,
      invalidatesTags: (_r, _e, { suiteId }) => [
        { type: "Run", id: suiteId },
        { type: "Case", id: suiteId },
        { type: "Suite", id: suiteId },
        { type: "Suite", id: "LIST" },
      ],
    }),
  }),
});

export const {
  useGetSuitesQuery,
  useGetSuiteQuery,
  useCreateSuiteMutation,
  useDeleteSuiteMutation,
  useGetCasesQuery,
  useCreateCaseMutation,
  useUpdateCaseMutation,
  useDeleteCaseMutation,
  useGetRunsQuery,
  useGetRunQuery,
} = experimentsApi;
