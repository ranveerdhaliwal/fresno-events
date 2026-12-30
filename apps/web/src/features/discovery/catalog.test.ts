import { expect, it } from "vitest";
import { getMockEventList } from "@/services/events.mock";
import { eventImage } from "@/lib/event-image";
import {
  holidayWeight,
  inCategory,
  ordered,
  picks,
  uniqueShows,
  venueAliases,
} from "./catalog";
const base = getMockEventList()[0]!;
const now = new Date("2026-12-27T03:00Z");
function example(title: string, startTs: string) {
  return {
    ...base,
    event: {
      ...base.event,
      id: title + startTs,
      title,
      startTs,
      status: "scheduled" as const,
      priority: 4 as const,
    },
  };
}
const nye = example("NYE 2027! Decades Party", "2027-01-01T05:00Z");
const jazz = example("Jazz", "2026-12-27T05:00Z");
it("ranks the Pacific December countdown over routine programs and ignores passed starts", () => {
  const past = example("Earlier", "2026-12-27T02:00Z");
  const next = example("January concert", "2027-01-01T09:00Z");
  expect(picks([past, jazz, nye, next], now, true)).toEqual([nye, jazz]);
  expect(
    picks(
      [example("Live Music every Sunday 2-5PM", "2026-12-28T00:00Z")],
      now,
      true,
    ),
  ).toHaveLength(0);
  expect(inCategory(nye, "seasonal")).toBe(true);
  expect(holidayWeight("NYE 2027", "2027-05-12")).toBe(0);
  expect(
    holidayWeight("Fourth of July fireworks", "2027-07-04"),
  ).toBeGreaterThan(0);
  expect(holidayWeight("Trunk or Treat", "2027-10-27")).toBeGreaterThan(0);
});
it("keeps repeat performances in a venue schedule, collapses them only on the home page", () => {
  const late = example("Jazz", "2026-12-27T06:00Z");
  expect(ordered([late, jazz], now)).toEqual([jazz, late]);
  expect(picks([late, jazz], now)).toEqual([jazz]);
  expect(uniqueShows([late, jazz, jazz])).toEqual([late, jazz]);
  expect(venueAliases("selland-arena-at-fresno-convention-center")).toContain(
    "selland-arena",
  );
  expect(venueAliases("tower-theatre-lounge")).toEqual([
    "tower-theatre-lounge",
  ]);
});
it("never shows a cancelled or postponed event as a highlight", () => {
  for (const status of ["postponed", "cancelled"] as const)
    expect(picks([{ ...nye, event: { ...nye.event, status } }], now)).toEqual(
      [],
    );
});
it("resolves the correct Sherlock artwork without replacing editorial art", () => {
  const event = {
    ...jazz.event,
    venueId: "52f14819-4578-4d78-baf9-a5daf31765d4",
    title: "Sherlock Holmes and the Adventure of the Fallen Soufflé",
  };
  expect(eventImage(event)).toContain("9ce67559");
  expect(eventImage(event, "https://example.org/art")).toBe(
    "https://example.org/art",
  );
  expect(eventImage({ ...event, venueId: "other" })).toBeNull();
});
