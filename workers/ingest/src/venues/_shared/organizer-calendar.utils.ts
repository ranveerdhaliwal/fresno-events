import type { NormalizedEvent, ScraperRun } from "@fresno-events/shared";
import { load } from "cheerio";
import { instantFromPacificLocal } from "@/lib/pacific-instant.utils";
import type { VenueConfig } from "@/venues/venue.types";

type Listing = (html: string, url: string) => NormalizedEvent[];
const slug = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-");
const clock = (date: string, text: string) => {
  const m = /^(\d{1,2}):([0-5]\d)\s*(AM|PM)$/i.exec(text.trim());
  if (!m || +m[1]! < 1 || +m[1]! > 12) return null;
  return instantFromPacificLocal(
    date,
    String((+m[1]! % 12) + (m[3]!.toUpperCase() === "PM" ? 12 : 0)).padStart(2, "0") + ":" + m[2]
  );
};
export const parseFox: Listing = (html, externalUrl) => {
  const $ = load(html),
    events: NormalizedEvent[] = [];
  $(".simcal-event-details").each((_, el) => {
    const card = $(el);
    const m = /^(Fresno|Clovis):\s*(.+)$/i.exec(card.find(".simcal-event-title").first().text().trim());
    const field = (key: string) =>
      card
        .find('[itemprop="' + key + '"]')
        .first()
        .attr("content") ?? "";
    const address = field("address"),
      start = field("startDate"),
      end = field("endDate");
    if (!m || !/T\d\d:\d\d.*(?:Z|[+-]\d\d:\d\d)$/.test(start) || !Number.isFinite(Date.parse(start))) return;
    const venueCity = m[1]!.toLowerCase() === "clovis" ? "Clovis" : "Fresno";
    if (!address.includes(", " + venueCity + ", CA")) return;
    const title = m[2]!.trim(),
      startTs = new Date(start).toISOString();
    const seriesId = "series:summerfox:" + venueCity + ":" + slug(title);
    events.push({
      title: /^karaoke$/i.test(title) ? "Karaoke at Summer Fox " + venueCity : title,
      startTs,
      source: "scrape:summerfoxbrewing.com",
      externalUrl,
      sourceEventId: seriesId + ":" + startTs,
      seriesId,
      seriesName: title,
      venueName: "Summer Fox Brewing - " + venueCity,
      venueCity,
      venueAddress: address.replace(/^.*?,\s*/, ""),
      category: /karaoke/i.test(title) ? "nightlife" : "community",
      ...(Date.parse(end) > Date.parse(start) ? { endTs: new Date(end).toISOString() } : {})
    });
  });
  return events;
};
export const parseElbow: Listing = (html, externalUrl) => {
  const $ = load(html),
    events: NormalizedEvent[] = [];
  $('[data-hook="event-list-item"]').each((_, el) => {
    const field = (key: string) =>
      $(el)
        .find('[data-hook="' + key + '"]')
        .first()
        .text()
        .trim();
    const title = field("ev-list-item-title"),
      address = field("location");
    const m = /^([A-Za-z]{3}) (\d{1,2}), (\d{4}), (.+)$/.exec(field("date"));
    if (!m || !title || !address.includes("731 W San Jose Ave, Fresno")) return;
    const month = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ").indexOf(m[1]!) + 1;
    if (!month) return;
    const startTs = clock([m[3], String(month).padStart(2, "0"), m[2]!.padStart(2, "0")].join("-"), m[4]!);
    if (startTs)
      events.push({
        title,
        startTs,
        source: "scrape:www.elbowroomfresno.com",
        externalUrl,
        sourceEventId: "elbow:" + slug(title) + ":" + startTs,
        venueCity: "Fresno",
        venueName: "Elbow Room Bar & Grill",
        venueAddress: address.slice(address.indexOf("731")),
        category: "food_drink"
      });
  });
  return events;
};
// A run's closing date is neither the opening performance's end time nor evidence of daily shows.
export const parsePlayers: Listing = (html, url) => {
  const $ = load(html),
    events: NormalizedEvent[] = [];
  $(".eventlist-event").each((_, el) => {
    const card = $(el),
      link = card.find(".eventlist-title-link").first(),
      href = link.attr("href");
    const title = link.text().trim(),
      address = card.find(".eventlist-meta-address").text().trim();
    const venueName = /^Roger Rocka/i.test(address)
      ? "Roger Rocka's Dinner Theater"
      : /^2nd Space/i.test(address)
        ? "2nd Space Theatre"
        : null;
    const first = card.find("time.event-time-localized").first();
    const startTs = clock(first.attr("datetime") ?? "", first.text());
    if (!title || !venueName || !startTs || !href?.startsWith("/see-a-show/")) return;
    events.push({
      title,
      startTs,
      source: "scrape:www.gcplayers.com",
      externalUrl: new URL(href, url).href,
      venueCity: "Fresno",
      venueName,
      category: "theater",
      sourceEventId: href + ":" + startTs
    });
  });
  return events;
};
export function calendarReader(config: VenueConfig, parse: Listing): ScraperRun {
  return async (ctx) => {
    const started = performance.now(),
      url = config.listingUrl;
    const errors: { source: string; message: string; recoverable: boolean }[] = [];
    const events = new Map<string, NormalizedEvent>();
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": ctx.userAgent },
        signal: ctx.signal ?? null
      });
      if (!response.ok) throw Error("Calendar HTTP " + response.status);
      const rows = parse(await response.text(), url);
      if (!rows.length) throw Error("No recognized calendar slots. Check dates, venues and markup.");
      for (const row of rows) {
        const ahead = Date.parse(row.startTs) - ctx.now.getTime();
        if (ahead >= 0 && ahead < 90 * 86400000 && !/\bcancel(?:led|ed)\b/i.test(row.title))
          events.set(row.sourceEventId!, row);
      }
    } catch (error) {
      if (ctx.signal?.aborted) throw error;
      errors.push({
        source: config.key,
        message: error instanceof Error ? error.message : String(error),
        recoverable: true
      });
    }
    return {
      source: config.key,
      runId: ctx.runId,
      events: [...events.values()],
      errors,
      metrics: {
        pagesVisited: 1,
        fetchUrls: [url],
        durationMs: Math.round(performance.now() - started)
      }
    };
  };
}
