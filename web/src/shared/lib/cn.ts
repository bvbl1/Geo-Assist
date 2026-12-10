import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const createId = (prefix = "") =>
  prefix + (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2, 12));
