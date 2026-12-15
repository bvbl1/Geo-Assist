import { describe, expect, it } from "vitest";
import { parseFilters, serializeFilters, toPlaceQuery } from "./filters";

const defaults = { radius: 1000, latitude: 51.1, longitude: 71.4 };

describe("explore URL filters", () => {
  it("round-trips through the URL", () => {
    const f = parseFilters(new URLSearchParams("q=Аст&category=cafe&tag=wifi&tag=quiet&geo=1&lat=51.12&lon=71.43&r=500&page=2"), defaults);
    expect(f).toMatchObject({ q: "Аст", category: "cafe", tags: ["wifi", "quiet"], geo: true, radius: 500, page: 2 });
    expect(parseFilters(serializeFilters(f), defaults)).toEqual(f);
  });

  it("drops invalid values and falls back to defaults", () => {
    const f = parseFilters(new URLSearchParams("category=bar&tag=Bad Tag&r=999999&page=-3&lat=200"), defaults);
    expect(f).toMatchObject({ category: "", tags: [], radius: 1000, page: 1, latitude: 51.1 });
  });

  it("maps to the API query (geo params only together, offset from page)", () => {
    const f = parseFilters(new URLSearchParams("page=3"), defaults);
    expect(toPlaceQuery(f)).toEqual({ limit: 20, offset: 40 });
    const g = parseFilters(new URLSearchParams("geo=1&r=300"), defaults);
    expect(toPlaceQuery(g)).toMatchObject({ latitude: 51.1, longitude: 71.4, radius_m: 300 });
  });
});
