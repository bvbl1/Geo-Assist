/**
 * Normalised, serialisable error used everywhere in the app (Redux state, RTK Query,
 * thunks). Components never see raw `Response`/`TypeError` objects.
 */
export interface AppError {
  status: number;
  code: string;
  message: string;
  retryable: boolean;
  details?: { field: string; reason: string }[];
  requestId?: string;
}

const MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: "Неверный email или пароль.",
  UNAUTHENTICATED: "Сессия истекла. Войдите снова.",
  EMAIL_ALREADY_EXISTS: "Этот email уже зарегистрирован.",
  FORBIDDEN: "Недостаточно прав для этого действия.",
  CSRF_REJECTED: "Запрос отклонён: адрес сайта не совпадает с APP_ORIGIN.",
  NOT_FOUND: "Ресурс не найден или удалён.",
  VERSION_CONFLICT: "Данные изменились в другой вкладке. Обновите страницу.",
  RATE_LIMITED: "Слишком много запросов. Повторите чуть позже.",
  VALIDATION_ERROR: "Проверьте значения полей.",
  BAD_REQUEST: "Неверный формат запроса.",
  SERVICE_UNAVAILABLE: "Сервис временно недоступен. Попробуйте ещё раз.",
  INTERNAL: "Внутренняя ошибка сервера.",
  NETWORK: "Нет ответа от сервера. Проверьте соединение.",
  TIMEOUT: "Сервер отвечает слишком долго.",
  ABORTED: "Запрос отменён.",
  INVALID_RESPONSE: "Сервер вернул неожиданный ответ.",
};

export function isAppError(value: unknown): value is AppError {
  return (
    typeof value === "object" &&
    value !== null &&
    "code" in value &&
    "status" in value &&
    "message" in value
  );
}

export function createAppError(
  status: number,
  code: string,
  message?: string,
  extra: Partial<AppError> = {},
): AppError {
  return {
    status,
    code,
    message: MESSAGES[code] ?? message ?? "Не удалось выполнить запрос.",
    retryable: status === 0 || status === 429 || status >= 500,
    ...extra,
  };
}

export function toAppError(error: unknown): AppError {
  if (isAppError(error)) return error;
  if (error instanceof DOMException && error.name === "AbortError")
    return createAppError(0, "ABORTED");
  if (error instanceof DOMException && error.name === "TimeoutError")
    return createAppError(0, "TIMEOUT");
  return createAppError(0, "NETWORK");
}

export const isAbortError = (error: unknown) =>
  isAppError(error) ? error.code === "ABORTED" : toAppError(error).code === "ABORTED";
