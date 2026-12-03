import { expect, it } from "vitest";
import { readCraftsCalendar } from "./run";
const ics = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "BEGIN:VTIMEZONE",
  "TZID:America/Los_Angeles",
  "BEGIN:STANDARD",
  "DTSTART:20261101T020000",
  "TZOFFSETFROM:-0700",
  "TZOFFSETTO:-0800",
  "END:STANDARD",
  "END:VTIMEZONE",
  "BEGIN:VEVENT",
  "UID:craft",
  "DTSTART;TZID=America/Los_Angeles:20261216T183000",
  "DTEND;TZID=America/Los_Angeles:20261216T203000",
  "RRULE:FREQ=MONTHLY;BYDAY=3WE;COUNT=3",
  "EXDATE;TZID=America/Los_Angeles:20270120T183000",
  "LOCATION:3034 Tulare St\\, Fresno\\, CA",
  "URL:https://www.lgbtqfresno.com/event/lgbtq-arts-crafts-night/",
  "SUMMARY:LGBTQ+ Arts &amp; Crafts Night",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");
it("expands only dated organizer occurrences, honoring excluded dates and location changes", () => {
  const now = new Date("2026-12-02T12:00:00Z");
  expect(readCraftsCalendar(ics, now).map((e) => e.startTs)).toEqual([
    "2026-12-17T02:30:00.000Z",
    "2027-02-18T02:30:00.000Z",
  ]);
  expect(
    readCraftsCalendar(ics.replace("3034 Tulare St", "Another Room"), now),
  ).toHaveLength(0);
});
