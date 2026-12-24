import { baseApi, type Envelope } from "@/shared/api";
import type { QueryLogRecord } from "../model/types";

export const queryLogApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getQueryLog: build.query<QueryLogRecord[], number>({
      query: (size) => `/research/query-log?size=${size}`,
      transformResponse: (r: Envelope<QueryLogRecord[]>) => r.data,
      keepUnusedDataFor: 300,
    }),
  }),
});

export const { useGetQueryLogQuery } = queryLogApi;
