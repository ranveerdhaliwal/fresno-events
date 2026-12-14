import {
  addDaysToIsoDate,
  confirmedFree,
  pacificStartOfDay,
  pacificTodayIso,
  type EventListItem
} from "@fresno-events/shared";

export const guides = {
  free: {
    title: "Free events in Fresno and Clovis",
    canonicalPath: "/free",
    description:
      "Seven days of events with confirmed free admission. Check each organizer’s registration rules and optional extras."
  },
  lights: {
    title: "Fresno holiday lights",
    canonicalPath: "/guide/lights",
    description:
      "Plan a night at Christmas Tree Lane or ZooLights. Choose a confirmed date before you head out."
  }
};
export type Guide = keyof typeof guides;
export function guideWindow(guide: Guide, today = pacificTodayIso()) {
  const from = guide === "free" || (today >= "2026-11-01" && today < "2027-01-04") ? today : "2026-11-01";
  const until = guide === "free" ? addDaysToIsoDate(today, 7) : "2027-01-04";
  return { from: pacificStartOfDay(from), until: pacificStartOfDay(until), archive: today >= until };
}
export function guideItems(guide: Guide, items: EventListItem[], now = new Date()) {
  const { archive } = guideWindow(guide, pacificTodayIso(now));
  return items
    .filter(
      ({ event }) =>
        event.status === "scheduled" &&
        (archive || (event.endTs ? Date.parse(event.endTs) > +now : Date.parse(event.startTs) >= +now)) &&
        (guide === "free" ? confirmedFree(event) : /^(ZooLights|Christmas Tree Lane)$/i.test(event.title))
    )
    .sort(
      (a, b) =>
        Date.parse(a.event.startTs) - Date.parse(b.event.startTs) || a.event.id.localeCompare(b.event.id)
    );
}
