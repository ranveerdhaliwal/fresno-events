import type { Event } from "@fresno-events/shared";

// The organizer uses this as the Christmas Tree Lane banner. The December
// 2026 manual series has no image IDs. An editor-supplied image always wins.
const laneBanner =
  "https://www.christmastreelane.com/wp-content/uploads/2015/12/15259745_1471638166194041_4308970891564464049_o.jpg";
export function eventImage(
  event: Pick<Event, "seriesId" | "venueId"> & { title?: string },
  url?: string | null,
) {
  if (
    /^NYE 2027! DECADES PARTY/i.test(event.title ?? "") &&
    url?.includes("s1.ticketm.net/dam/c/")
  )
    return "https://images.squarespace-cdn.com/content/v1/5354320ae4b0b5927b888e0b/1796870678317-KM0N6D8YNULLYPZLWGFQ/NYEstrumWEB.jpg";
  if (url?.trim()) return url;
  if (
    event.venueId === "52f14819-4578-4d78-baf9-a5daf31765d4" &&
    /sherlock holmes.*fallen souffl/i.test(event.title ?? "")
  ) {
    return "https://images.squarespace-cdn.com/content/v1/65ab252d1d35cd21d2074d37/9ce67559-0299-483c-83b9-a519f88e328b/12.png";
  }
  return event.seriesId === "series:christmas-tree-lane:2026" &&
    event.venueId === "c35761d6-7777-4502-9693-a9ce8caf4159"
    ? laneBanner
    : null;
}
