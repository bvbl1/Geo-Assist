import { Suspense, type ReactNode } from "react";
import { DashboardPage } from "@/features/analytics/pages";
import { AssistantPage } from "@/features/assistant/pages";
import { ExperimentsPage, RunPage, SuitePage } from "@/features/experiments/pages";
import { ExplorePage, FavoritesPage, PlacePage } from "@/features/explore/pages";
import { LoginPage, ProfilePage, RegisterPage } from "@/features/auth/pages";
import { SettingsPage } from "@/features/settings/pages";
import { NotificationsPage } from "@/features/notifications/pages";
import { QueryLogPage } from "@/features/query-log/pages";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { RequireAuth } from "@/features/auth";
import { Spinner } from "@/shared/ui";
import { AppShell } from "./layout/AppShell";
import { ErrorBoundary } from "./ErrorBoundary";

/*
 * BASELINE (Assignment 2 "before" state): every screen is imported eagerly, so the
 * initial bundle contains all features, recharts and leaflet. The optimized version
 * restores route-level code splitting with React.lazy + Suspense.
 */
const auth = (el: ReactNode) => <RequireAuth>{el}</RequireAuth>;

export function AppRoutes() {
  const location = useLocation();
  return (
    <AppShell>
      <ErrorBoundary key={location.pathname}>
        <Suspense
          fallback={
            <div className="grid h-64 place-items-center">
              <Spinner />
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={auth(<DashboardPage />)} />
            <Route path="/assistant" element={auth(<AssistantPage />)} />
            <Route path="/experiments" element={auth(<ExperimentsPage />)} />
            <Route path="/experiments/:suiteId" element={auth(<SuitePage />)} />
            <Route path="/experiments/:suiteId/runs/:runId" element={auth(<RunPage />)} />
            <Route path="/query-log" element={<QueryLogPage />} />
            <Route path="/explore" element={<ExplorePage />} />
            <Route path="/places/:id" element={<PlacePage />} />
            <Route path="/favorites" element={auth(<FavoritesPage />)} />
            <Route path="/profile" element={auth(<ProfilePage />)} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </AppShell>
  );
}
