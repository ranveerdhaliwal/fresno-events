import ICAL from "ical.js";
import { load } from "cheerio";
import type { NormalizedEvent } from "@fresno-events/shared";
import type { IngestEnv } from "@/env";
import { getPacificDateTimeParts } from "@/lib/pacific-instant.utils";
import type { VenueConfig, VenueRunContext } from "@/venues/venue.types";
import configJson from "./venue.config.json";

export const config = configJson as VenueConfig;
const feed = "https://www.lgbtqfresno.com/?method=ical&id=19648";

export function readCraftsCalendar(text: string, now: Date): NormalizedEvent[] {
  const root = new ICAL.Component(ICAL.parse(text));
  const components = root.getAllSubcomponents("vevent");
  const parent = components.find(
    (c) =>
      !c.hasProperty("recurrence-id") &&
      c.getFirstPropertyValue("url") === config.listingUrl,
  );
  if (!parent) throw new Error("Expected the arts and crafts calendar entry");
  if (parent.getFirstPropertyValue("status") === "CANCELLED") return [];
  const series = new ICAL.Event(parent);
  const end = now.getTime() + 90 * 86400000;
  const iterator = series.iterator();
  const events: NormalizedEvent[] = [];
  // A moved occurrence still uses the date of its original recurrence ID.
  for (
    let recurrence = iterator.next();
    recurrence;
    recurrence = iterator.next()
  ) {
    if (recurrence.toJSDate().getTime() > end) break;
    const slot = series.getOccurrenceDetails(recurrence);
    if (slot.item.component.getFirstPropertyValue("status") === "CANCELLED")
      continue;
    if (
      slot.startDate.isDate ||
      slot.startDate.zone.tzid !== "America/Los_Angeles"
    )
      continue;
    const start = slot.startDate.toJSDate();
    if (start <= now || start.getTime() > end) continue;
    const location = slot.item.location || series.location;
    if (
      !/^3034 Tulare (?:St\.?|Street),\s*Fresno,\s*CA(?:\s+93721)?$/i.test(
        location.trim(),
      )
    )
      continue;
    const date = getPacificDateTimeParts(recurrence.toJSDate()).date;
    const endTs = slot.endDate.toJSDate().toISOString();
    events.push({
      source: "scrape:lgbtqfresno.com",
      sourceEventId: "lgbtq-arts-crafts-night:" + date,
      title: load(slot.item.summary || series.summary).text(),
      venueName: "Queer Collective Fresno",
      venueCity: "Fresno",
      venueAddress: location,
      venueLat: 36.7415479,
      venueLng: -119.7791787,
      category: "art",
      tags: ["arts and crafts", "LGBTQ+"],
      startTs: start.toISOString(),
      ...(endTs > start.toISOString() ? { endTs } : {}),
      externalUrl: config.listingUrl,
      timezone: "America/Los_Angeles",
    });
  }
  return events;
}

export async function run(_env: IngestEnv, ctx: VenueRunContext) {
  const base = {
    listingUrlsFound: 1,
    detailUrlsVisited: 0,
    llmCalls: 0,
    debug: { listingUrls: [config.listingUrl], fetchUrls: [feed] },
  };
  try {
    const response = await fetch(feed, {
      headers: { "User-Agent": ctx.userAgent },
      signal: ctx.signal ?? null,
    });
    if (!response.ok) throw Error("Organizer calendar HTTP " + response.status);
    return {
      ...base,
      events: readCraftsCalendar(await response.text(), new Date()),
      errors: [],
    };
  } catch (error) {
    if (ctx.signal?.aborted) throw error;
    return {
      ...base,
      events: [],
      errors: [
        {
          source: config.key,
          url: feed,
          message: String(error),
          recoverable: true,
        },
      ],
    };
  }
}
