import { load } from "cheerio";
import { getPacificDateTimeParts } from "@/lib/pacific-instant.utils";

export const boxOfficeIndex = "https://us.atgtickets.com/whats-on/fresno/";
const names = new Map([
  [
    "lively arts foundation presents central california ballets nutcracker",
    "laf nutcracker",
  ],
  [
    "world ballet company the sleeping beauty with a live orchestra",
    "world ballet company the sleeping beauty",
  ],
  ["sesame street live elmos got the moves", "elmos got the moves"],
]);

function matchTitle(title: string) {
  const key = title
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return names.get(key) ?? key;
}

export function readBoxOfficeIndex(html: string) {
  const $ = load(html);
  const links = new Map<string, Set<string>>();
  for (const heading of $("a[href] h2")) {
    const path = $(heading).closest("a").attr("href") ?? "";
    if (
      !/^\/events\/[a-z0-9-]+\/(?:selland-arena|saroyan-theatre|fresno-convention-center)\/$/.test(
        path,
      )
    )
      continue;
    const key = matchTitle($(heading).text());
    const urls = links.get(key) ?? new Set<string>();
    urls.add(new URL(path, boxOfficeIndex).href);
    links.set(key, urls);
  }
  return (title: string) => {
    const urls = links.get(matchTitle(title));
    return urls?.size === 1 ? [...urls][0] : undefined;
  };
}

export function boxOfficeShowtimes(html: string, url: string) {
  const $ = load(html);
  const result = new Set<string>();
  for (const script of $('script[type="application/ld+json"]')) {
    try {
      const event = JSON.parse($(script).text());
      if (
        !/Event$/.test(event["@type"]) ||
        event.url !== url ||
        !/\/EventScheduled$/.test(event.eventStatus ?? "")
      )
        continue;
      if (
        !/^\d{4}-\d\d-\d\dT\d\d:\d\d.*(?:Z|[+-]\d\d:\d\d)$/.test(
          event.startDate,
        )
      )
        continue;
      const instant = new Date(event.startDate);
      if (Number.isFinite(instant.getTime())) result.add(instant.toISOString());
    } catch {
      /* Other structured-data blocks can be unrelated or malformed. */
    }
  }
  return [...result];
}

export function timeForDate(starts: string[], date: string) {
  const local = starts
    .map((start) => getPacificDateTimeParts(new Date(start)))
    .filter((t) => t.date === date);
  return local.length === 1
    ? local[0]!.hour * 100 + local[0]!.minute
    : undefined;
}

/** Only a dated ticket button corroborates a specific admission time. */
export function datedTicketLabels(html: string) {
  const $ = load(html);
  return new Set(
    $("a[href] span")
      .toArray()
      .map((el) => $(el).text().trim())
      .filter((text) => /^Buy tickets for .+ at .+ PT$/.test(text)),
  );
}

const ticketDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles",
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
});
const ticketClock = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});
export function uniqueTicketStart(
  starts: string[],
  labels: Set<string> | undefined,
) {
  if (starts.length !== 1 || !labels) return;
  const instant = new Date(starts[0]!);
  const prefix = "Buy tickets for " + ticketDate.format(instant) + " at ";
  const dated = [...labels].filter((label) => label.startsWith(prefix));
  if (
    dated.length === 1 &&
    dated[0] === prefix + ticketClock.format(instant) + " PT"
  )
    return starts[0];
}
