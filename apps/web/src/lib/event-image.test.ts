import { expect, it } from "vitest";
import { eventImage } from "./event-image";
it("uses a series-specific fallback without replacing an editor's chosen image", () => {
  const lane = {
    seriesId: "series:christmas-tree-lane:2026",
    venueId: "c35761d6-7777-4502-9693-a9ce8caf4159"
  };
  expect(eventImage(lane)).toContain("www.christmastreelane.com/");
  expect(eventImage(lane, "/editor.jpg")).toBe("/editor.jpg");
  expect(eventImage({ ...lane, seriesId: "other" })).toBeNull();
  expect(eventImage({ ...lane, venueId: "other" })).toBeNull();
});
