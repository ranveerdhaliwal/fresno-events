import { it, expect } from "vitest";
import { calendarExport } from "./calendar-export";
import { getMockEventList } from "@/services/events.mock";
it("keeps a stable UID, escapes input and omits unconfirmed end times", () => {
  const { event, venue } = getMockEventList()[0]!;
  const { endTs, ...base } = event;
  const item = {
    ...base,
    status: "scheduled" as const,
    title: "Raúl, piano;\n" + "🎹".repeat(35),
    startTs: "2027-02-06T03:30:00Z"
  };
  const data = calendarExport(item, venue)!;
  expect(data.ics).toContain("UID:" + item.id + "@whatupfresno.com");
  expect(data.ics).toContain("DTSTART:20270206T033000Z");
  expect(data.ics).toContain("Raúl\\, piano\\;\\n");
  expect(data.ics).not.toContain("DTEND:");
  expect(data.ics.split("\r\n").every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true);
  expect(calendarExport({ ...item, status: "postponed" }, venue)).toBeNull();
  expect(calendarExport({ ...item, startTs: "2027-02-06T08:00:00Z" }, venue)).toBeNull();
});
