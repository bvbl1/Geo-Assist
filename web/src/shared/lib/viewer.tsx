import { createContext, useContext, type ReactNode } from "react";

/**
 * Minimal "who is looking" contract for features that are not about auth
 * (e.g. explore shows favorite buttons only to signed-in users). The `auth`
 * feature owns the session; the app layer bridges it here, so features do not
 * import `auth` and do not read its slice by shape.
 */
export interface Viewer {
  signedIn: boolean;
  userId: string | null;
  isAdmin: boolean;
}

const ViewerContext = createContext<Viewer>({ signedIn: false, userId: null, isAdmin: false });

export function ViewerProvider({ value, children }: { value: Viewer; children: ReactNode }) {
  return <ViewerContext.Provider value={value}>{children}</ViewerContext.Provider>;
}

export const useViewer = () => useContext(ViewerContext);
