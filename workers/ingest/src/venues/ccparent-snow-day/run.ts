import { load } from "cheerio";
import type { NormalizedEvent } from "@fresno-events/shared";
import type { IngestEnv } from "@/env";
import {
  getPacificDateTimeParts,
  instantFromPacificLocal,
} from "@/lib/pacific-instant.utils";
import { parseFairTimeRangeFromText } from "@/scrapers/fresno-fair-api.utils";
import type { VenueConfig, VenueRunContext } from "@/venues/venue.types";
import configJson from "./venue.config.json";

export const config = configJson as VenueConfig;
type CalendarEntry = {
  start_date: string;
  url: string;
  timezone: string;
  status: string;
  description: string;
};

export function readSnowDay(entry: CalendarEntry): NormalizedEvent | undefined {
  if (
    entry.status !== "publish" ||
    entry.timezone !== "America/Los_Angeles" ||
    !entry.url.startsWith("https://ccparent.com/calendar-event/")
  )
    return;
  const date = entry.start_date.slice(0, 10);
  const noon = new Date(date + "T12:00:00Z");
  if (!Number.isFinite(noon.getTime())) return;
  const monthDay = new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(noon);
  const $ = load(entry.description);
  for (const paragraph of $("p")) {
    const row = $(paragraph);
    if (
      row.find("b,strong").first().text().trim().toLowerCase() !==
      "community snow day in clovis"
    )
      continue;
    const words = row.text().replace(/(\d)(st|nd|rd|th)\b/gi, "$1");
    if (
      !new RegExp("\\b" + monthDay + "\\b", "i").test(words) ||
      !/Pasa Tiempo Park,\s*3355 Barstow (?:Avenue|Ave\.?),\s*Clovis/i.test(
        words,
      )
    )
      continue;
    if (/\bcancell?ed\b|\bpostponed\b/i.test(words)) continue;
    const times = parseFairTimeRangeFromText(
      words.replace(/([ap])\.m\./gi, "$1m"),
    );
    if (!times?.endClock) continue;
    const startTs = instantFromPacificLocal(date, times.startClock);
    const endTs = instantFromPacificLocal(date, times.endClock);
    if (!startTs || !endTs || endTs <= startTs) continue;
    return {
      source: "scrape:ccparent.com",
      sourceEventId: "clovis-community-snow-day:" + date,
      title: "Community Snow Day in Clovis",
      venueName: "Pasa Tiempo Park",
      venueAddress: "3355 Barstow Ave",
      venueCity: "Clovis",
      startTs,
      endTs,
      timezone: "America/Los_Angeles",
      category: "family",
      externalUrl: entry.url,
    };
  }
}

export async function run(_env: IngestEnv, ctx: VenueRunContext) {
  const now = new Date();
  const url = new URL("https://ccparent.com/wp-json/tribe/events/v1/events");
  url.search = new URLSearchParams({
    search: "Community Snow Day",
    start_date: getPacificDateTimeParts(now).date,
    end_date: getPacificDateTimeParts(new Date(now.getTime() + 90 * 86400000))
      .date,
    per_page: "50",
  }).toString();
  const urls: string[] = [];
  const events = new Map<string, NormalizedEvent>();
  const errors = [];
  try {
    for (let page = 1; ; page++) {
      url.searchParams.set("page", String(page));
      urls.push(url.href);
      const response = await fetch(url, {
        headers: { "User-Agent": ctx.userAgent },
        signal: ctx.signal ?? null,
      });
      if (!response.ok) throw Error("Calendar HTTP " + response.status);
      const data = (await response.json()) as {
        events: CalendarEntry[];
        total_pages: number;
      };
      if (!Array.isArray(data.events) || !Number.isInteger(data.total_pages))
        throw Error("Unexpected calendar response");
      for (const row of data.events) {
        const event = readSnowDay(row);
        if (event && Date.parse(event.startTs) > now.getTime())
          events.set(event.sourceEventId, event);
      }
      if (page >= data.total_pages) break;
      if (page >= 5) throw Error("Calendar response exceeded five pages");
    }
  } catch (error) {
    if (ctx.signal?.aborted) throw error;
    errors.push({
      source: config.key,
      url: url.href,
      message: String(error),
      recoverable: true,
    });
  }
  return {
    events: [...events.values()],
    errors,
    listingUrlsFound: 1,
    detailUrlsVisited: 0,
    llmCalls: 0,
    debug: { listingUrls: [config.listingUrl], fetchUrls: urls },
  };
}
