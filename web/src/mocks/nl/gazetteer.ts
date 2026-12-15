import type { AnchorSpec } from "@/entities/spatial-intent";

/**
 * Small gazetteer of Astana reference objects for the rule-based prototype.
 * Coordinates are approximate (demo only). Aliases are lowercase stems that
 * survive Russian case endings ("байтерек" matches "Байтерека", "Байтереком").
 */
export interface GazetteerEntry extends AnchorSpec {
  aliases: string[];
}

export const GAZETTEER: GazetteerEntry[] = [
  { id: "aitu", name: "Astana IT University", latitude: 51.0905, longitude: 71.4182, aliases: ["aitu", "аиту", "астана ит", "astana it", "айти университет", "ит университет"] },
  { id: "enu", name: "ЕНУ им. Гумилёва", latitude: 51.1614, longitude: 71.4655, aliases: ["ену", "enu", "гумилев", "евразийск"] },
  { id: "nu", name: "Назарбаев Университет", latitude: 51.0905, longitude: 71.3982, aliases: ["назарбаев университет", "nazarbayev", "назарбаев универ"] },
  { id: "bayterek", name: "Байтерек", latitude: 51.1283, longitude: 71.4305, aliases: ["байтерек", "baiterek", "bayterek", "центр города", "центре города", "центра города"] },
  { id: "khan-shatyr", name: "Хан Шатыр", latitude: 51.1324, longitude: 71.4036, aliases: ["хан шатыр", "хан-шатыр", "khan shatyr", "шатыр"] },
  { id: "expo", name: "EXPO / Нур Алем", latitude: 51.0889, longitude: 71.4158, aliases: ["экспо", "expo", "нур алем", "нур-алем"] },
  { id: "mega", name: "Mega Silk Way", latitude: 51.0893, longitude: 71.4089, aliases: ["mega silk way", "мега силк", "силк вэй", "мега", "меги", "меге", "мегой"] },
  { id: "akorda", name: "Акорда", latitude: 51.1257, longitude: 71.4462, aliases: ["акорд", "ак орд", "ак-орд", "akorda"] },
  { id: "nurly-zhol", name: "Вокзал «Нурлы Жол»", latitude: 51.11, longitude: 71.5327, aliases: ["нурлы жол", "нурлы-жол", "вокзал"] },
  { id: "central-park", name: "Центральный парк", latitude: 51.1555, longitude: 71.4207, aliases: ["центральный парк", "центральном парке", "центрального парка", "central park"] },
  { id: "astana-arena", name: "Астана Арена", latitude: 51.1083, longitude: 71.4024, aliases: ["астана арен", "astana arena", "арена", "арены", "арене"] },
  { id: "hazret-sultan", name: "Мечеть Хазрет Султан", latitude: 51.1253, longitude: 71.472, aliases: ["хазрет султан", "хазрет-султан", "мечеть", "мечети"] },
];

/** Generic words that refer to several entries at once → clarification. */
export const AMBIGUOUS_ALIASES: { aliases: string[]; word: string; ids: string[] }[] = [
  { word: "университет", aliases: ["университет", "универ", "вуз"], ids: ["aitu", "enu", "nu"] },
  { word: "торговый центр", aliases: ["торговый центр", "торгового центра", "торговом центре", "тц"], ids: ["mega", "khan-shatyr"] },
  { word: "центр", aliases: ["центр"], ids: ["bayterek", "central-park"] },
];

export const byId = (id: string) => GAZETTEER.find((g) => g.id === id);

export const toAnchor = ({ id, name, latitude, longitude }: GazetteerEntry): AnchorSpec => ({
  id,
  name,
  latitude,
  longitude,
});

/** Landmarks offered when the user has not named a reference object. */
export const SUGGESTED_ANCHORS = ["aitu", "bayterek", "khan-shatyr", "expo"];
