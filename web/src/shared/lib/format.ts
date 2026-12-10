export type DistanceUnits = "auto" | "m" | "km";

export const CATEGORY_LABELS: Record<string, string> = {
  cafe: "Кафе",
  park: "Парк",
  library: "Библиотека",
  coworking: "Коворкинг",
  attraction: "Достопримечательность",
};

export function formatDistance(meters: number | null | undefined, units: DistanceUnits = "auto") {
  if (meters == null || !Number.isFinite(meters)) return "";
  const km = () =>
    `${(meters / 1000).toLocaleString("ru-RU", { maximumFractionDigits: meters < 10000 ? 1 : 0 })} км`;
  if (units === "km") return km();
  if (units === "m") return `${Math.round(meters).toLocaleString("ru-RU")} м`;
  return meters < 1000 ? `${Math.round(meters)} м` : km();
}

export function formatDateTime(value: string | number | null | undefined) {
  if (value == null) return "—";
  return new Date(value).toLocaleString("ru-RU", { dateStyle: "medium", timeStyle: "short" });
}

export function formatRelativeTime(value: string | number, now = Date.now()) {
  const diff = Math.round((new Date(value).getTime() - now) / 1000);
  const rtf = new Intl.RelativeTimeFormat("ru", { numeric: "auto" });
  const abs = Math.abs(diff);
  if (abs < 60) return rtf.format(diff, "second");
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  return rtf.format(Math.round(diff / 86400), "day");
}

export const formatPercent = (ratio: number | null | undefined) =>
  ratio == null ? "—" : `${Math.round(ratio * 1000) / 10}%`;

export const formatMs = (ms: number | null | undefined) =>
  ms == null ? "—" : ms < 1000 ? `${Math.round(ms)} мс` : `${(ms / 1000).toFixed(1)} с`;

export function pluralRu(n: number, [one, few, many]: [string, string, string]) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

/** Only same-origin, non-auth paths are allowed as post-login redirects. */
export function safeReturnPath(value: string | null, fallback = "/dashboard") {
  return value &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\") &&
    !value.startsWith("/login") &&
    !value.startsWith("/register")
    ? value
    : fallback;
}
