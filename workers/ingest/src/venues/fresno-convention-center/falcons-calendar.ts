import ICAL from "ical.js";
import type { NormalizedEvent } from "@fresno-events/shared";
import { getPacificDateTimeParts } from "@/lib/pacific-instant.utils";

// Subscription advertised on the team's /calendar page.
export const falconsCalendar =
  "https://web.api.digitalshift.ca/events/ical?csid=b2592b77-d22c-480a-882a-dcfcd3bde7ce";

export function readHomeGames(text: string) {
  const games = new Map<string, string[]>();
  const calendar = new ICAL.Component(ICAL.parse(text));
  if (calendar.name !== "vcalendar")
    throw new Error("Invalid Falcons calendar");
  for (const item of calendar.getAllSubcomponents("vevent")) {
    const game = new ICAL.Event(item);
    const opponent = /^Fresno Falcons vs (.+)$/i.exec(game.summary)?.[1];
    if (
      !opponent ||
      item.getFirstPropertyValue("status") === "CANCELLED" ||
      game.startDate.zone.tzid !== "UTC"
    )
      continue;
    const start = game.startDate.toJSDate();
    const key =
      getPacificDateTimeParts(start).date + "|" + opponent.trim().toLowerCase();
    const slot = games.get(key) ?? [];
    slot.push(start.toISOString());
    games.set(key, slot);
  }
  return games;
}

export function reconcileHomeGame(
  event: NormalizedEvent,
  games: Map<string, string[]>,
) {
  const opponent = event.title.match(/^(.+) at Fresno Falcons$/i)?.[1];
  if (!opponent || event.venueName !== "Selland Arena") return event;
  const date = getPacificDateTimeParts(new Date(event.startTs)).date;
  const starts = games.get(date + "|" + opponent.toLowerCase());
  if (starts?.length !== 1) return null;
  if (event.startTs === starts[0]) return event;
  const { endTs: _oldEnd, ...fields } = event;
  return { ...fields, startTs: starts[0]! };
}
