import { it, expect } from "vitest";
import { homeSearch } from "./WeekendPage";
it("retains weekend filters on shared links only in weekend mode", () => {
  const options = {
    scope: "weekend",
    friday: "2026-12-18",
    day: "Sat",
    free: true,
    category: "family",
    area: "Clovis",
    picks: true,
    view: "map"
  };
  expect(homeSearch(options)).toEqual(options);
  expect(homeSearch({ ...options, scope: "today" })).toEqual({ scope: "today" });
  expect(homeSearch({ scope: "weekend", friday: "2026-99-99", category: "bogus", day: "Mon" })).toEqual({
    scope: "weekend"
  });
  expect(homeSearch({ scope: "weekend", friday: "2026-12-19" })).toEqual({ scope: "weekend" });
});
