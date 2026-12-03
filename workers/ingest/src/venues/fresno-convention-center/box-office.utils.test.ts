import { describe, expect, it } from "vitest";
import {
  boxOfficeShowtimes,
  readBoxOfficeIndex,
  timeForDate,
} from "./box-office.utils";
import { parseConventionCalendar } from "./convention-calendar.utils";

const path = "/events/aaa-live-tour/selland-arena/";
const url = "https://us.atgtickets.com" + path;
const card = (path: string) => `<a href="${path}"><h2>AAA Live Tour</h2></a>`;
const item = {
  EventID: 12,
  Name: "AAA Live Tour",
  DetailURL: "https://www.eventsfresno.com/events/2026/aaa",
  Time: null,
  TimeIsSpecified: false,
  IsPrivate: false,
  IsMemberOnly: false,
};
const parse = (description: string, times: string[]) =>
  parseConventionCalendar(
    {
      d: {
        Days: [
          {
            DateString: "12/27/2026",
            Times: [{ Items: [{ ...item, LongDescription: description }] }],
          },
        ],
      },
    },
    new Date("2026-12-02"),
    readBoxOfficeIndex(card(path)),
    new Map([[url, times]]),
  );

describe("Convention Center box-office corroboration", () => {
  it("accepts repeated identical cards and refuses ambiguous buildings or offsite cards", () => {
    expect(readBoxOfficeIndex(card(path) + card(path))("AAA Live Tour")).toBe(
      url,
    );
    expect(
      readBoxOfficeIndex(
        card(path) + card(path.replace("selland-arena", "saroyan-theatre")),
      )("AAA Live Tour"),
    ).toBeUndefined();
    expect(
      readBoxOfficeIndex(card("https://example.org" + path))("AAA Live Tour"),
    ).toBeUndefined();
  });
  it("requires the scheduled show page and one showtime on the venue's Pacific date", () => {
    const event = {
      "@type": "TheaterEvent",
      url,
      eventStatus: "https://schema.org/EventScheduled",
      startDate: "2026-12-27T19:30:00-08:00",
    };
    const script = (data: object) =>
      `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
    const html = [
      event,
      event,
      { ...event, url: "https://example.org" },
      { ...event, eventStatus: "https://schema.org/EventCancelled" },
      { ...event, startDate: "2026-12-27T10:00:00" },
    ]
      .map(script)
      .join("");
    const times = boxOfficeShowtimes(html, url);
    expect(times).toEqual(["2026-12-28T03:30:00.000Z"]);
    expect(parse("", times).events[0]).toMatchObject({
      venueName: "Selland Arena",
      startTs: times[0],
      ticketUrl: url,
    });
    expect(timeForDate(times, "2026-12-28")).toBeUndefined();
    expect(parse("", [...times, "2026-12-28T02:30:00Z"]).events).toHaveLength(
      0,
    );
    expect(
      parse(
        '<a href="https://us.atgtickets.com/events/aaa-live-tour/saroyan-theatre/">Tickets</a>',
        times,
      ).events,
    ).toHaveLength(0);
  });
});
