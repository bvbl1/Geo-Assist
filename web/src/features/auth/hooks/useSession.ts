import { useAppSelector } from "@/shared/model/hooks";
import { selectIsAdmin, selectSessionStatus, selectUser } from "../model/session-slice";

/** Facade over the session slice for components. */
export function useSession() {
  return {
    user: useAppSelector(selectUser),
    status: useAppSelector(selectSessionStatus),
    isAdmin: useAppSelector(selectIsAdmin),
  };
}
