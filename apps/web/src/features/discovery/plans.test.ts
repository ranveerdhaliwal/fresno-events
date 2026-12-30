import { expect, it } from "vitest";
import { getMockEventList } from "@/services/events.mock";
import { forPlan, validPlan, groupPlanDates } from "./plans";
const sample = getMockEventList()[0]!;
const now = new Date("2026-12-26T17:00:00Z");
const item = {
  ...sample,
  event: {
    ...sample.event,
    startTs: "2026-12-27T02:00:00Z",
    status: "scheduled" as const,
    category: "music" as const,
    priceMin: 12,
    priceMax: 18,
    currency: "USD" as const
  }
};
it("uses Fresno evenings, excludes expired starts and keeps venue follows local", () => {
  expect(forPlan([item], "tonight", [], now)).toHaveLength(1);
  expect(forPlan([item], "date", [], new Date("2026-12-27T03:00:00Z"))).toHaveLength(0);
  expect(forPlan([item], "following", [], now)).toHaveLength(0);
  expect(forPlan([item], "following", [item.venue.slug], now)).toHaveLength(1);
  expect(validPlan("constructor")).toBe(false);
});
it("does not promise an expensive range is under $20", () => {
  expect(forPlan([item], "budget", [], now)).toHaveLength(1);
  expect(forPlan([{ ...item, event: { ...item.event, priceMax: 45 } }], "budget", [], now)).toHaveLength(0);
});
it("only groups matching programs at the same location and keeps both IDs", () => {
  const a = { ...item, event: { ...item.event, seriesId: "festival" } };
  const b = { ...a, event: { ...a.event, id: "later", startTs: "2026-12-28T02:00:00Z" } };
  const other = { ...a, event: { ...a.event, id: "concert", title: "Concert" } };
  const branch = { ...a, venue: { ...a.venue, id: "branch" } };
  expect(groupPlanDates([a, b, other, branch])).toEqual([[a, b], [other], [branch]]);
});
