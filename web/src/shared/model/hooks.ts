import { useDispatch } from "react-redux";
import type { ThunkDispatch, UnknownAction } from "@reduxjs/toolkit";

/**
 * Dispatch that accepts thunks. Features cannot import `AppDispatch` from `app/`
 * (that would invert the dependency direction), so this is typed loosely here and
 * the concrete store type is checked in `app/store.ts`.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyThunkDispatch = ThunkDispatch<any, any, UnknownAction>;
export const useAppDispatch = useDispatch.withTypes<AnyThunkDispatch>();
export { useSelector as useAppSelector, useStore } from "react-redux";
