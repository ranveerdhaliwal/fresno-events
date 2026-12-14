import type { Event } from "@fresno-events/shared";

// The organizer uses this as the Christmas Tree Lane banner. The December
// 2026 manual series has no image IDs. An editor-supplied image always wins.
const laneBanner =
  "https://www.christmastreelane.com/wp-content/uploads/2015/12/15259745_1471638166194041_4308970891564464049_o.jpg";
export function eventImage(event: Pick<Event, "seriesId" | "venueId">, url?: string | null) {
  if (url?.trim()) return url;
  return event.seriesId === "series:christmas-tree-lane:2026" &&
    event.venueId === "c35761d6-7777-4502-9693-a9ce8caf4159"
    ? laneBanner
    : null;
}
