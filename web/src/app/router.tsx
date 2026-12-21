import { lazy, Suspense, type ComponentType, type ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { RequireAuth } from "@/features/auth";
import { Spinner } from "@/shared/ui";
import { AppShell } from "./layout/AppShell";
import { ErrorBoundary } from "./ErrorBoundary";

/** Each feature's screens come from its `pages.ts` entry and become a separate chunk. */
function page<M>(load: () => Promise<M>, pick: (m: M) => ComponentType) {
  return lazy(async () => ({ default: pick(await load()) }));
}

const DashboardPage = page(() => import("@/features/analytics/pages"), (m) => m.DashboardPage);
const AssistantPage = page(() => import("@/features/assistant/pages"), (m) => m.AssistantPage);
const ExperimentsPage = page(() => import("@/features/experiments/pages"), (m) => m.ExperimentsPage);
const SuitePage = page(() => import("@/features/experiments/pages"), (m) => m.SuitePage);
const RunPage = page(() => import("@/features/experiments/pages"), (m) => m.RunPage);
const ExplorePage = page(() => import("@/features/explore/pages"), (m) => m.ExplorePage);
const PlacePage = page(() => import("@/features/explore/pages"), (m) => m.PlacePage);
const FavoritesPage = page(() => import("@/features/explore/pages"), (m) => m.FavoritesPage);
const LoginPage = page(() => import("@/features/auth/pages"), (m) => m.LoginPage);
const RegisterPage = page(() => import("@/features/auth/pages"), (m) => m.RegisterPage);
const ProfilePage = page(() => import("@/features/auth/pages"), (m) => m.ProfilePage);
const SettingsPage = page(() => import("@/features/settings/pages"), (m) => m.SettingsPage);
const NotificationsPage = page(() => import("@/features/notifications/pages"), (m) => m.NotificationsPage);
const QueryLogPage = page(() => import("@/features/query-log/pages"), (m) => m.QueryLogPage);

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
