import type { NormalizedEvent } from "@fresno-events/shared";
import { load } from "cheerio";
import { z } from "zod";
import { instantFromPacificLocal } from "@/lib/pacific-instant.utils";
import { resolveKnownVenueLocation } from "@/lib/known-venue-location.utils";
import { parseFairTimeRangeFromText } from "@/scrapers/fresno-fair-api.utils";
import { timeForDate } from "./box-office.utils";
import { inferConventionCategory } from "./convention-category.utils";

const calendar = z.object({
  d: z.object({
    Days: z.array(
      z.object({
        DateString: z.string(),
        Times: z.array(
          z.object({
            Items: z.array(
              z.object({
                EventID: z.number().int(),
                Name: z.string(),
                DetailURL: z.string(),
                Time: z.number().nullable(),
                TimeIsSpecified: z.boolean(),
                IsPrivate: z.boolean(),
                IsMemberOnly: z.boolean(),
                LongDescription: z.string().nullish(),
                ShortDescription: z.string().nullish(),
                ImageOrVideoThumbnailWithPath: z.string().nullish(),
                EventTimeRangeString: z.string().nullish(),
              }),
            ),
          }),
        ),
      }),
    ),
  }),
});

export function parseConventionCalendar(
  raw: unknown,
  now: Date,
  lookup?: (title: string) => string | undefined,
  showtimes = new Map<string, string[]>(),
) {
  const missingTimes = new Set<string>();
  const events: NormalizedEvent[] = [];
  const held: { title: string; date: string; reason: string }[] = [];
  for (const day of calendar.parse(raw).d.Days) {
    const [month, dayOfMonth, year] = day.DateString.split("/");
    const date = [year, month, dayOfMonth].join("-");
    for (const block of day.Times)
      for (const item of block.Items) {
        if (item.IsPrivate || item.IsMemberOnly) continue;
        const hold = (reason: string) =>
          held.push({ title: item.Name, date, reason });
        if (
          !/^https:\/\/www\.eventsfresno\.com\/events\//.test(item.DetailURL)
        ) {
          hold("Missing venue event page");
          continue;
        }
        const $ = load(item.LongDescription ?? "");
        const ticketLinks = $("a[href]")
          .toArray()
          .map((a) => $(a).attr("href") ?? "")
          .filter((link) =>
            /^https:\/\/us\.atgtickets\.com\/events\//.test(link),
          );
        const catalogUrl = lookup?.(item.Name);
        if (catalogUrl) ticketLinks.push(catalogUrl);
        const rooms = new Set(
          ticketLinks.flatMap((link) => {
            const roomSlug = new URL(link).pathname.split("/")[3];
            if (roomSlug === "selland-arena") return ["Selland Arena"];
            if (roomSlug === "saroyan-theatre")
              return ["William Saroyan Theatre"];
            if (roomSlug === "fresno-convention-center")
              return ["Fresno Convention Center"];
            return [];
          }),
        );
        if (rooms.size !== 1) {
          hold("No unambiguous building in the official ticket link");
          continue;
        }
        if (
          ticketLinks.some((link) => {
            const ticketMonth = link.match(
              /\/calendar\/(\d{4}-\d{2})-\d{2}/,
            )?.[1];
            return ticketMonth && ticketMonth !== date.slice(0, 7);
          })
        ) {
          hold("Ticket calendar month conflicts with venue date");
          continue;
        }
        const officialUrl = ticketLinks.find(
          (link) => !link.includes("/calendar/"),
        );
        const time = item.TimeIsSpecified
          ? item.Time
          : officialUrl && timeForDate(showtimes.get(officialUrl) ?? [], date);
        if (
          typeof time !== "number" ||
          !Number.isInteger(time) ||
          time < 0 ||
          time >= 2400 ||
          time % 100 >= 60
        ) {
          if (officialUrl && !item.TimeIsSpecified)
            missingTimes.add(officialUrl);
          hold("No explicit showtime");
          continue;
        }
        const clock = String(time).padStart(4, "0");
        const startTs = instantFromPacificLocal(
          date,
          clock.slice(0, 2) + ":" + clock.slice(2),
        );
        if (!startTs) {
          hold("Invalid Pacific date/time");
          continue;
        }
        if (Date.parse(startTs) <= now.getTime()) continue;
        const venueName = [...rooms][0]!;
        $("br").replaceWith(" ");
        $("a").remove();
        const description = $.root().text().trim().replace(/\s+/g, " ");
        const isHockey = /^Fresno Falcons$/i.test(item.Name.trim());
        const opponent = description
          .match(/^Fresno Falcons vs\.?\s*(.+)$/i)?.[1]
          ?.trim();
        if (isHockey && !opponent) {
          hold("Hockey matchup missing opponent");
          continue;
        }
        const title = isHockey
          ? `${opponent} at Fresno Falcons`
          : item.Name.trim();
        const ticketUrl = officialUrl;
        const imageUrl = item.ImageOrVideoThumbnailWithPath;
        const range = parseFairTimeRangeFromText(
          item.EventTimeRangeString ?? "",
        );
        const endTs =
          range?.endClock && range.startClock.replace(":", "") === clock
            ? instantFromPacificLocal(date, range.endClock)
            : null;
        events.push({
          source: "scrape:events.fresnoconventioncenter.com",
          sourceEventId: `venue:fresno-convention-center:${item.EventID}:${date}:${clock}`,
          title,
          venueName,
          ...resolveKnownVenueLocation(venueName),
          startTs,
          ...(endTs && endTs > startTs ? { endTs } : {}),
          category: isHockey
            ? "sports"
            : inferConventionCategory(title, venueName),
          externalUrl: item.DetailURL,
          ...(ticketUrl ? { ticketUrl } : {}),
          ...(imageUrl?.startsWith("https://") ? { imageUrl } : {}),
          ...(description ? { descriptionText: description } : {}),
        });
      }
  }
  // Distinct provider IDs can advertise the very same matchup, building and time.
  const slots = new Map<string, NormalizedEvent[]>();
  for (const e of events) {
    const slot = JSON.stringify([
      e.title.toLowerCase(),
      e.venueName,
      e.startTs,
    ]);
    const group = slots.get(slot) ?? [];
    group.push(e);
    slots.set(slot, group);
  }
  const accepted: NormalizedEvent[] = [];
  for (const group of slots.values()) {
    if (group.length === 1) accepted.push(group[0]!);
    else
      for (const e of group)
        held.push({
          title: e.title,
          date: e.startTs,
          reason: "Conflicting duplicate provider slot",
        });
  }
  return { events: accepted, held, missingTimes };
}
