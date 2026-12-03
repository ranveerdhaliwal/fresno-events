import { describe, expect, it } from "vitest";
import { parseConventionCalendar } from "./convention-calendar.utils";

const item = {
  EventID: 90,
  Name: "Fresno Falcons",
  Time: 1805,
  TimeIsSpecified: true,
  IsPrivate: false,
  IsMemberOnly: false,
  DetailURL: "https://www.eventsfresno.com/events/2027/home-game",
  LongDescription:
    'Fresno Falcons vs. Minnesota Northern Lights<br><a href="https://us.atgtickets.com/events/fresno-falcons/selland-arena/calendar/2027-02-01">Buy tickets</a>',
};
const parse = (...items: (typeof item)[]) =>
  parseConventionCalendar(
    { d: { Days: [{ DateString: "02/06/2027", Times: [{ Items: items }] }] } },
    new Date("2026-12-02"),
  );
describe("Convention Center dated calendar", () => {
  it("retains distinct performances, local start time, room, and matchup", () => {
    const { events } = parse(item, { ...item, Time: 1400 });
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({
      title: "Minnesota Northern Lights at Fresno Falcons",
      startTs: "2027-02-07T02:05:00.000Z",
      venueName: "Selland Arena",
      venueLat: 36.73295,
    });
    expect(events[0]?.ticketUrl).toBeUndefined();
    expect(events[0]?.sourceEventId).not.toBe(events[1]?.sourceEventId);
  });
  it("holds conflicting duplicate IDs, unknown rooms or times, and inconsistent ticket months", () => {
    const { events, held } = parse(
      item,
      {
        ...item,
        EventID: 91,
        LongDescription: item.LongDescription.replace("vs. ", "vs."),
      },
      { ...item, TimeIsSpecified: false },
      { ...item, LongDescription: "No building given" },
      {
        ...item,
        LongDescription: item.LongDescription.replace(
          "2027-02-01",
          "2027-03-01",
        ),
      },
    );
    expect(events).toHaveLength(0);
    expect(held).toHaveLength(5);
  });
});
