import { createContext, useContext, type ReactNode } from "react";
import type { CoreServices } from "./contracts";

/**
 * React side of dependency injection: the same service container that is passed to
 * thunks (`extraArgument`) is provided to components. Hooks ask for the slice of
 * services they need via a type parameter, e.g. `useServices<AssistantDeps>()`.
 */
const ServicesContext = createContext<CoreServices | null>(null);

export function ServicesProvider({
  services,
  children,
}: {
  services: CoreServices;
  children: ReactNode;
}) {
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>;
}

export function useServices<T extends object = CoreServices>(): T {
  const services = useContext(ServicesContext);
  if (!services) throw new Error("useServices must be used inside <ServicesProvider>");
  return services as unknown as T;
}
