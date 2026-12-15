import { useMemo, type ReactNode } from "react";
import { Provider } from "react-redux";
import { BrowserRouter } from "react-router-dom";
import { PreferencesProvider, ViewerProvider } from "@/shared/lib";
import { ServicesProvider } from "@/shared/services";
import { useAppSelector } from "@/shared/model/hooks";
import { selectPreferences, useApplyTheme } from "@/features/settings";
import { useGetMeQuery, useSession } from "@/features/auth";
import type { Services } from "./composition";
import type { AppStore } from "./store";

/**
 * Bridges feature-owned state into the cross-feature contexts of `shared`
 * (Context API as a dependency-inversion seam) and bootstraps the session.
 */
function Bridges({ children }: { children: ReactNode }) {
  useApplyTheme();
  useGetMeQuery(); // initial session check; the session slice reacts to the result
  const preferences = useAppSelector(selectPreferences);
  const { user, status, isAdmin } = useSession();
  const viewer = useMemo(
    () => ({ signedIn: status === "authenticated", userId: user?.id ?? null, isAdmin }),
    [status, user?.id, isAdmin],
  );
  return (
    <PreferencesProvider value={preferences}>
      <ViewerProvider value={viewer}>{children}</ViewerProvider>
    </PreferencesProvider>
  );
}

export function AppProviders({
  store,
  services,
  children,
  router = true,
}: {
  store: AppStore;
  services: Services;
  children: ReactNode;
  router?: boolean;
}) {
  const content = <Bridges>{children}</Bridges>;
  return (
    <Provider store={store}>
      <ServicesProvider services={services}>{router ? <BrowserRouter>{content}</BrowserRouter> : content}</ServicesProvider>
    </Provider>
  );
}
