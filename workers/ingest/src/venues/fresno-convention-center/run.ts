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
  datedTicketLabels,
  uniqueTicketStart,
  boxOfficeIndex,
  readBoxOfficeIndex,
  boxOfficeShowtimes,
} from "./box-office.utils";
import {
  falconsCalendar,
  readHomeGames,
  reconcileHomeGame,
} from "./falcons-calendar";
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
    const fetchSourcePage = async (url: string) => {
      base.debug.fetchUrls.push(url);
      try {
        const page = await fetch(url, {
          headers: { "User-Agent": ctx.userAgent },
          signal: ctx.signal
            ? AbortSignal.any([ctx.signal, AbortSignal.timeout(10000)])
            : AbortSignal.timeout(10000),
        });
        if (page.ok) return await page.text();
        console.warn("Convention Center source HTTP", page.status, url);
      } catch (error) {
        if (ctx.signal?.aborted) throw error;
        console.warn("Convention Center source unavailable", url);
      }
      return "";
    };
    const lookup = readBoxOfficeIndex(await fetchSourcePage(boxOfficeIndex));
    let result = parseConventionCalendar(raw, now, lookup);
    const showtimes = new Map<string, string[]>();
    const labels = new Map<string, Set<string>>();
    const urls = new Set(result.missingTimes);
    for (const event of result.events) {
      if (event.ticketUrl?.startsWith("https://us.atgtickets.com/events/"))
        urls.add(event.ticketUrl);
    }
    // Fetch each show once across all dates. Prioritize listings without a clock.
    const details = [...urls].slice(0, 18);
    for (let i = 0; i < details.length; i += 3) {
      await Promise.all(
        details.slice(i, i + 3).map(async (url) => {
          const html = await fetchSourcePage(url);
          showtimes.set(url, boxOfficeShowtimes(html, url));
          labels.set(url, datedTicketLabels(html));
        }),
      );
    }
    result = parseConventionCalendar(raw, now, lookup, showtimes);
    const held = result.held;
    const errors = [];
    let games = new Map<string, string[]>();
    if (result.events.some((e) => e.title.endsWith(" at Fresno Falcons"))) {
      const calendar = await fetchSourcePage(falconsCalendar);
      try {
        games = readHomeGames(calendar);
      } catch (error) {
        errors.push({
          source: config.key,
          url: falconsCalendar,
          message: "Falcons calendar unavailable: " + String(error),
          recoverable: true,
        });
      }
    }
    const dayKey = (e: (typeof result.events)[number]) =>
      e.ticketUrl + "|" + getPacificDateTimeParts(new Date(e.startTs)).date;
    const perDay = new Map<string, number>();
    for (const e of result.events)
      perDay.set(dayKey(e), (perDay.get(dayKey(e)) ?? 0) + 1);
    const events = result.events.flatMap((event) => {
      const date = getPacificDateTimeParts(new Date(event.startTs)).date;
      const game = reconcileHomeGame(event, games);
      if (!game) {
        held.push({
          title: event.title,
          date,
          reason: "No unique home game in the Falcons team schedule",
        });
        return [];
      }
      const times = (showtimes.get(event.ticketUrl ?? "") ?? []).filter(
        (t) => getPacificDateTimeParts(new Date(t)).date === date,
      );
      // Multiple admissions on either side need editorial matching.
      if (
        event.ticketUrl &&
        showtimes.has(event.ticketUrl) &&
        !showtimes.get(event.ticketUrl)?.length
      ) {
        held.push({
          title: event.title,
          date,
          reason: "Box-office performance details unavailable",
        });
        return [];
      }
      if (times.length && !times.includes(game.startTs)) {
        const corrected = uniqueTicketStart(
          times,
          labels.get(event.ticketUrl ?? ""),
        );
        if (corrected && perDay.get(dayKey(event)) === 1) {
          const { endTs: _oldEnd, ...fields } = game;
          return Date.parse(corrected) > now.getTime()
            ? [{ ...fields, startTs: corrected }]
            : [];
        }
        held.push({
          title: event.title,
          date,
          reason: "Box-office showtime differs from the venue calendar",
        });
        return [];
      }
      return Date.parse(game.startTs) > now.getTime() ? [game] : [];
    });
    base.detailUrlsVisited = details.length;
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
      errors,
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
