import type { IngestEnv } from "@/env";
import { getPacificDateTimeParts } from "@/lib/pacific-instant.utils";
import { buildFresnoFairApiPayload } from "@/scrapers/fresno-fair-api.utils";
import type {
  VenueConfig,
  VenueRunContext,
  VenueRunResult,
} from "@/venues/venue.types";
import { parseConventionCalendar } from "./convention-calendar.utils";
import {
  boxOfficeIndex,
  readBoxOfficeIndex,
  boxOfficeShowtimes,
} from "./box-office.utils";
import configJson from "./venue.config.json";

export const config = configJson as VenueConfig;
const apiUrl = new URL(
  "/services/eventsservice.asmx/GetEventDaysByList",
  config.listingUrl,
).href;

export async function run(
  _env: IngestEnv,
  ctx: VenueRunContext,
): Promise<VenueRunResult> {
  const now = new Date();
  const start = Date.parse(getPacificDateTimeParts(now).date + "T12:00:00Z");
  const dates = Array.from({ length: 90 }, (_, i) => {
    const [year, month, day] = new Date(start + i * 86400000)
      .toISOString()
      .slice(0, 10)
      .split("-");
    return [month, day, year].join("/");
  });
  const base = {
    listingUrlsFound: 1,
    detailUrlsVisited: 0,
    llmCalls: 0,
    debug: { listingUrls: [config.listingUrl], fetchUrls: [apiUrl] },
  };
  try {
    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": ctx.userAgent,
      },
      body: JSON.stringify(buildFresnoFairApiPayload(dates.join(","))),
      ...(ctx.signal ? { signal: ctx.signal } : {}),
    });
    if (!response.ok) throw Error(`Calendar HTTP ${response.status}`);
    const raw = await response.json();
    const fetchBoxOfficePage = async (url: string) => {
      base.debug.fetchUrls.push(url);
      try {
        const page = await fetch(url, {
          headers: { "User-Agent": ctx.userAgent },
          signal: ctx.signal
            ? AbortSignal.any([ctx.signal, AbortSignal.timeout(10000)])
            : AbortSignal.timeout(10000),
        });
        if (page.ok) return await page.text();
        console.warn("Convention Center box office HTTP", page.status, url);
      } catch (error) {
        if (ctx.signal?.aborted) throw error;
        console.warn("Convention Center box office unavailable", url);
      }
      return "";
    };
    const lookup = readBoxOfficeIndex(await fetchBoxOfficePage(boxOfficeIndex));
    let result = parseConventionCalendar(raw, now, lookup);
    if (result.missingTimes.size) {
      const showtimes = new Map<string, string[]>();
      for (const url of [...result.missingTimes].slice(0, 8)) {
        showtimes.set(url, boxOfficeShowtimes(await fetchBoxOfficePage(url), url));
      }
      result = parseConventionCalendar(raw, now, lookup, showtimes);
    }
    const { events, held } = result;
    base.detailUrlsVisited = base.debug.fetchUrls.length - 2;
    console.log(
      JSON.stringify({
        event: "convention_calendar_review",
        emitted: events.length,
        held,
      }),
    );
    return {
      ...base,
      events,
      errors: [],
      debug: {
        ...base.debug,
        note: `${held.length} source entries held for room, time or identity review`,
      },
    };
  } catch (error) {
    return {
      ...base,
      events: [],
      errors: [
        {
          source: "venue-ingest:fresno-convention-center",
          url: apiUrl,
          message: error instanceof Error ? error.message : String(error),
          recoverable: true,
        },
      ],
    };
  }
}
