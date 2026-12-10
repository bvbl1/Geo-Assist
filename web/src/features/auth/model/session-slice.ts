import { createAction, createSlice, isAnyOf } from "@reduxjs/toolkit";
import type { User } from "@/shared/api";
import { authApi } from "../api/auth-api";

export type SessionStatus = "unknown" | "authenticated" | "anonymous";

export interface SessionState {
  user: User | null;
  status: SessionStatus;
}

/** Public event: the server answered 401 to some request — the cookie expired. */
export const sessionExpired = createAction("auth/sessionExpired");

const { getMe, login, logout, updateProfile } = authApi.endpoints;

/**
 * Who is signed in. The slice does not fetch anything itself: it reacts to the
 * results of auth endpoints (extraReducers + matchers), so state transitions are
 * predictable and fully described here.
 */
export const sessionSlice = createSlice({
  name: "session",
  initialState: { user: null, status: "unknown" } as SessionState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(sessionExpired, () => ({ user: null, status: "anonymous" }))
      .addMatcher(isAnyOf(getMe.matchFulfilled, login.matchFulfilled, updateProfile.matchFulfilled), (s, { payload }) => {
        s.user = payload;
        s.status = "authenticated";
      })
      .addMatcher(getMe.matchRejected, (s, { payload, error }) => {
        // Aborted/condition-skipped requests must not log the user out.
        if (error?.name === "ConditionError" || error?.message === "Aborted") return;
        if (payload?.status === 401 || s.status === "unknown") {
          s.user = null;
          s.status = "anonymous";
        }
      })
      .addMatcher(logout.matchFulfilled, () => ({ user: null, status: "anonymous" }));
  },
  selectors: {
    selectUser: (s) => s.user,
    selectSessionStatus: (s) => s.status,
    selectIsAdmin: (s) => s.user?.role === "admin",
  },
});

export const { selectUser, selectSessionStatus, selectIsAdmin } = sessionSlice.selectors;

/** Public event: user signed out (app layer clears caches/other slices on it). */
export const loggedOut = logout.matchFulfilled;
