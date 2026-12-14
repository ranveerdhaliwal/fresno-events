import { canonicalUrl, type Event, type Venue } from "@fresno-events/shared";
import { isAllDayPacificStart } from "./pacific-time";

const stamp = (ts: string) => new Date(ts).toISOString().replace(/[-:]|\.\d{3}/g, "");
const escapeText = (s: string) =>
  s
    .replace(/\\/g, "\\\\")
    .replace(/\r\n?|\n/g, "\\n")
    .replace(/[,;]/g, "\\$&");
// RFC 5545 counts octets including the continuation space.
function fold(line: string) {
  const encoder = new TextEncoder();
  let size = 0,
    out = "";
  for (const char of line) {
    const width = encoder.encode(char).length;
    if (size + width > 75) {
      out += "\r\n ";
      size = 1;
    }
    out += char;
    size += width;
  }
  return out;
}

export function calendarExport(event: Event, venue: Venue, now = new Date()) {
  if (
    event.status !== "scheduled" ||
    isAllDayPacificStart(event.startTs) ||
    !Number.isFinite(Date.parse(event.startTs)) ||
    /\b(?:time (?:tba|tbd)|(?:tba|tbd) time)\b/i.test(event.title)
  )
    return null;
  const url = canonicalUrl("/event/" + encodeURIComponent(event.slug));
  const location = [venue.name, venue.address, venue.city, "CA"].filter(Boolean).join(", ");
  const start = stamp(event.startTs);
  const end = event.endTs && Date.parse(event.endTs) > Date.parse(event.startTs) ? stamp(event.endTs) : null;
  const google = new URL("https://calendar.google.com/calendar/render");
  google.search = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    location,
    details: url,
    ctz: "America/Los_Angeles",
    dates: start + "/" + (end ?? start)
  }).toString();
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//What Up Fresno//Events//EN",
    "BEGIN:VEVENT",
    "UID:" + escapeText(event.id) + "@whatupfresno.com",
    "DTSTAMP:" + stamp(now.toISOString()),
    "DTSTART:" + start,
    ...(end ? ["DTEND:" + end] : []),
    "SUMMARY:" + escapeText(event.title),
    "LOCATION:" + escapeText(location),
    "URL:" + url,
    "DESCRIPTION:" + escapeText(url),
    "END:VEVENT",
    "END:VCALENDAR"
  ];
  return { google: google.href, ics: lines.map(fold).join("\r\n") + "\r\n" };
}
