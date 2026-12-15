import { z } from "zod";
import { CATEGORY_CODES } from "@/shared/api";

const bytes = (s: string) => new TextEncoder().encode(s).length;

export const loginSchema = z.object({
  email: z.string().trim().email("Введите корректный email"),
  password: z.string().min(1, "Введите пароль"),
});

const displayName = z
  .string()
  .trim()
  .min(1, "Введите имя")
  .max(80, "Не более 80 символов");

export const registerSchema = loginSchema.extend({
  display_name: displayName,
  password: z.string().refine((s) => bytes(s) >= 12 && bytes(s) <= 72, "Пароль: от 12 до 72 байт"),
  preferred_categories: z.array(z.enum(CATEGORY_CODES as [string, ...string[]])).max(5),
});

export const profileSchema = z.object({
  display_name: displayName,
  preferred_categories: z.array(z.enum(CATEGORY_CODES as [string, ...string[]])).max(5),
});

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type ProfileValues = z.infer<typeof profileSchema>;
