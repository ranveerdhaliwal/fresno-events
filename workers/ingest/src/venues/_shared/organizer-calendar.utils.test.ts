import { describe, it, expect } from "vitest";
import { parseFox, parseElbow, parsePlayers } from "./organizer-calendar.utils";
import { dedupeScrapeBatch } from "@/lib/scrape-batch-dedupe.utils";
const url = "https://example.org/calendar";
describe("official slots", () => {
  it("preserves simultaneous branches and separate dates, rejects a conflicting location", async () => {
    const card = (city: string, date: string, location = city) =>
      '<div class="simcal-event-details"><b class="simcal-event-title">' +
      city +
      ': Karaoke</b><meta itemprop="address" content="Venue, 1 Main, ' +
      location +
      ', CA"><time itemprop="startDate" content="' +
      date +
      'T19:00:00-08:00"></time></div>';
    const events = parseFox(
      card("Fresno", "2026-12-26") +
        card("Clovis", "2026-12-26") +
        card("Clovis", "2027-01-02") +
        card("Clovis", "2027-01-03", "Fresno"),
      url
    );
    expect(events).toHaveLength(3);
    expect(events.map((x) => x.title)).toEqual([
      "Karaoke at Summer Fox Fresno",
      "Karaoke at Summer Fox Clovis",
      "Karaoke at Summer Fox Clovis"
    ]);
    expect((await dedupeScrapeBatch(events)).events).toHaveLength(3);
    expect(events[0]?.seriesId).not.toEqual(events[1]?.seriesId);
    expect(events[1]?.seriesId).toEqual(events[2]?.seriesId);
  });
  it("reads the Pacific time and keeps programs on the same URL separate", () => {
    const card = (time: string) =>
      '<div data-hook="event-list-item"><b data-hook="ev-list-item-title">Dinner</b><span data-hook="date">Jan 21, 2027, ' +
      time +
      '</span><span data-hook="location">731 W San Jose Ave, Fresno</span></div>';
    const rows = parseElbow(card("6:30 PM") + card("8:30 PM") + card("TBA"), url);
    expect(rows.map((x) => x.startTs)).toEqual(["2027-01-22T02:30:00.000Z", "2027-01-22T04:30:00.000Z"]);
    expect(new Set(rows.map((x) => x.sourceEventId)).size).toBe(2);
  });
  it("does not turn production ranges into nightly slots", () => {
    const rows = parsePlayers(
      '<div class="eventlist-event"><a class="eventlist-title-link" href="/see-a-show/play">Play</a><div class="eventlist-meta-address">2nd Space Theatre</div><time class="event-time-localized" datetime="2027-01-02">8:00 PM</time><time class="event-time-localized" datetime="2027-02-21">4:00 PM</time></div>',
      url
    );
    expect(rows.map((x) => [x.startTs, x.endTs])).toEqual([["2027-01-03T04:00:00.000Z", undefined]]);
  });
});
