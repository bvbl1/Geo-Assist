import type { CategoryCode } from "@/entities/place";
import type { ParsedTurn, TargetSpec } from "@/entities/spatial-intent";
import { AMBIGUOUS_ALIASES, GAZETTEER, byId, toAnchor } from "./gazetteer";

/**
 * Rule-based parser of one Russian message into a `ParsedTurn`.
 * This is a deliberately small PROTOTYPE that stands in for the thesis method
 * behind the `NlInterpreter` port; it is not the research contribution.
 */

const CATEGORIES: { code: CategoryCode; stems: string[]; label: string }[] = [
  { code: "cafe", stems: ["кафе", "кофейн", "кофе", "cafe", "coffee"], label: "кафе" },
  { code: "coworking", stems: ["коворкинг", "coworking", "поработать", "рабочее место"], label: "коворкинги" },
  { code: "library", stems: ["библиотек", "читальн", "library"], label: "библиотеки" },
  { code: "attraction", stems: ["достопримечательн", "музе", "памятник", "посмотреть"], label: "достопримечательности" },
  { code: "park", stems: ["парк", "сквер", "погулять"], label: "парки" },
];

const TAGS: { tag: string; stems: string[]; label: string }[] = [
  { tag: "wifi", stems: ["wifi", "wi-fi", "вайфай", "вай-фай", "интернет"], label: "с wifi" },
  { tag: "quiet", stems: ["тих", "спокойн"], label: "тихие" },
  { tag: "outdoor", stems: ["на улице", "открыт", "на свежем воздухе"], label: "на открытом воздухе" },
];

const STOP_ANCHORS = new Set(["мной", "меня", "нас", "дома", "домом", "работы"]);

export function normalize(text: string) {
  return (
    " " +
    text
      .toLowerCase()
      .replace(/ё/g, "е")
      .replace(/[«»"“”!?;:()]/g, " ")
      .replace(/,(?!\d)/g, " ")
      .replace(/\s+/g, " ")
      .trim() +
    " "
  );
}

function cut(text: string, fragment: string) {
  return text.replace(fragment, " ");
}

export function targetLabel(category: CategoryCode | undefined, tags: string[]) {
  const base = CATEGORIES.find((c) => c.code === category)?.label ?? "места";
  const quiet = tags.includes("quiet") ? "тихие " : "";
  const rest = TAGS.filter((t) => t.tag !== "quiet" && tags.includes(t.tag)).map((t) => t.label);
  return [quiet + base, ...rest].join(" ");
}

export interface ParseOutput {
  parsed: ParsedTurn;
  /** Tags mentioned without a category ("а с wifi?") — merged into the previous target. */
  tagsOnly?: string[];
  /** Anything recognised at all. */
  recognised: boolean;
}

export function parseMessage(message: string): ParseOutput {
  let text = normalize(message);
  const parsed: ParsedTurn = {};

  if (/новый поиск|начн\w* сначала|сброс|забудь/.test(text)) parsed.reset = true;

  // 1. Reference object (longest alias first, matched text is removed so that
  //    "Центральный парк" is not also read as the category "парк").
  const aliases = GAZETTEER.flatMap((g) => g.aliases.map((a) => ({ a, g }))).sort((x, y) => y.a.length - x.a.length);
  for (const { a, g } of aliases) {
    const i = text.indexOf(a);
    if (i >= 0 && /[\s-]/.test(text[i - 1] ?? " ")) {
      parsed.anchor = toAnchor(g);
      text = cut(text, a);
      break;
    }
  }
  if (!parsed.anchor) {
    for (const amb of AMBIGUOUS_ALIASES) {
      const hit = amb.aliases.find((a) => new RegExp(`[\\s]${a}`).test(text));
      if (hit) {
        parsed.anchorCandidates = amb.ids.map((id) => toAnchor(byId(id)!));
        text = cut(text, hit);
        break;
      }
    }
  }
  if (!parsed.anchor && !parsed.anchorCandidates) {
    const m = text.match(/(?:рядом с[о]?|возле|около|недалеко от|поблизости от|вблизи)\s+([a-zа-я0-9-]{3,}(?:\s+[a-zа-я0-9-]{3,})?)/);
    const word = m?.[1]?.trim();
    if (word && !STOP_ANCHORS.has(word.split(" ")[0]!) && !CATEGORIES.some((c) => c.stems.some((s) => word.startsWith(s))))
      parsed.unknownAnchor = word;
  }

  // 2. Distance.
  const num = text.match(/(\d+(?:[.,]\d+)?)\s*(км|километр\w*|м|метр\w*)(?=\s)/);
  if (num) {
    const value = Number(num[1]!.replace(",", "."));
    parsed.distance = Math.round(num[2]!.startsWith("к") ? value * 1000 : value);
    text = cut(text, num[0]);
  } else if (/пол\s?километра/.test(text)) parsed.distance = 500;
  else if (/(в пределах|в радиусе|не дальше|не далее)\s+(одного\s+)?километр/.test(text)) parsed.distance = 1000;
  if (/без ограничени|любом расстоянии|расстояние не важно|убери (ограничение|радиус)/.test(text)) parsed.distance = null;

  // 3. Relation and result count.
  if (/ближайш/.test(text)) {
    parsed.relation = "nearest";
    const n = text.match(/(\d+)\s+ближайш|ближайш\w*\s+(\d+)/);
    if (n) parsed.limit = Number(n[1] ?? n[2]);
    else if (/ближайш(ее|ую|ий|ая)\s/.test(text)) parsed.limit = 1;
  } else if (parsed.distance && /(в пределах|в радиусе|не дальше|не далее|радиус|до\s)/.test(text)) {
    parsed.relation = "within";
  } else if (parsed.distance === undefined && /(рядом|возле|около|недалеко|поблизости|вблизи)/.test(text)) {
    parsed.relation = "near";
  }
  const top = text.match(/(?:топ|первые|покажи)\s+(\d+)(?=\s)/);
  if (top && parsed.limit === undefined) parsed.limit = Number(top[1]);

  // 4. Target: category + tags.
  const category = CATEGORIES.find((c) => c.stems.some((s) => text.includes(s)))?.code;
  const tags = TAGS.filter((t) => t.stems.some((s) => text.includes(s))).map((t) => t.tag);
  let tagsOnly: string[] | undefined;
  if (category) {
    const target: TargetSpec = { category, tags, label: targetLabel(category, tags) };
    parsed.target = target;
  } else if (tags.length) tagsOnly = tags;

  const recognised =
    Object.keys(parsed).length > 0 || Boolean(tagsOnly);
  return { parsed, tagsOnly, recognised };
}
