import { expect, it } from "vitest";
import type { NormalizedEvent } from "@fresno-events/shared";
import { readHomeGames, reconcileHomeGame } from "./falcons-calendar";
import { datedTicketLabels, uniqueTicketStart } from "./box-office.utils";
const home = {
  title: "Stockton Thunder at Fresno Falcons",
  venueName: "Selland Arena",
  startTs: "2027-03-01T02:05:00.000Z",
  source: "manual",
  sourceEventId: "original",
  endTs: "2027-03-01T05:00:00.000Z",
} satisfies NormalizedEvent;
const game = (title: string, extra = "") =>
  [
    "BEGIN:VEVENT",
    "UID:g1",
    "DTSTART:20270301T000500Z",
    "SUMMARY:" + title,
    extra,
    "END:VEVENT",
  ]
    .filter(Boolean)
    .join("\r\n");
it("uses the Pacific game date and ignores away, cancelled, missing and ambiguous games", () => {
  const parse = (...games: string[]) =>
    readHomeGames(
      ["BEGIN:VCALENDAR", "VERSION:2.0", ...games, "END:VCALENDAR"].join(
        "\r\n",
      ),
    );
  const slot = game("Fresno Falcons vs Stockton Thunder");
  expect(reconcileHomeGame(home, parse(slot))).toEqual({
    ...home,
    startTs: "2027-03-01T00:05:00.000Z",
    endTs: undefined,
  });
  for (const other of [
    parse(slot, slot),
    parse(game("Stockton Thunder vs Fresno Falcons")),
    parse(game("Fresno Falcons vs Stockton Thunder", "STATUS:CANCELLED")),
  ])
    expect(reconcileHomeGame(home, other)).toBeNull();
});
it("requires a unique dated ticket offer matching the structured performance", () => {
  const time = "2027-02-24T03:30:00.000Z";
  const label = (clock: string) =>
    `<a href="/ticket"><span>Buy tickets for Tue, Feb 23, 2027 at ${clock} PM PT</span></a>`;
  expect(
    uniqueTicketStart([time], datedTicketLabels(label("7:30") + label("7:30"))),
  ).toBe(time);
  expect(
    uniqueTicketStart([time], datedTicketLabels(label("7:30") + label("2:00"))),
  ).toBeUndefined();
  expect(
    uniqueTicketStart([time], datedTicketLabels(label("7:00"))),
  ).toBeUndefined();
});
