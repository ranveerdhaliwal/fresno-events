import { expect, it, afterEach } from "vitest";
import { key, storeSaved, readSaved, draft } from "./saved";
afterEach(() => localStorage.removeItem(key));
it("persists only a dated selection and drafts a correction", () => {
  const event = {
    id: "one",
    title: "A & B",
    startTs: "2027-02-05T20:00Z",
    slug: "one",
    privateField: "omit"
  };
  storeSaved([event]);
  expect(readSaved()[0]?.id).toBe("one");
  expect(localStorage.getItem(key)).not.toContain("omit");
  expect(decodeURIComponent(draft(event))).toContain("https://whatupfresno.com/event/one");
  expect(draft()).toContain("mailto:hello@whatupfresno.com");
  localStorage.setItem(key, "broken");
  expect(readSaved()).toEqual([]);
});
