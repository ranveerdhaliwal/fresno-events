import { expect, it } from "vitest";
import { readSnowDay } from "./run";
const entry = {
  status: "publish",
  timezone: "America/Los_Angeles",
  url: "https://ccparent.com/calendar-event/roundup/",
  start_date: "2026-12-06 00:00:00",
  description:
    "<p><b>Community Snow Day in Clovis</b> on <b>December 6th</b> from 11 a.m.–2 p.m. Pasa Tiempo Park, 3355 Barstow Avenue, Clovis.</p>",
};
it("extracts the individual Snow Day only from the matching date and location", () => {
  expect(readSnowDay(entry)).toMatchObject({
    startTs: "2026-12-06T19:00:00.000Z",
    endTs: "2026-12-06T22:00:00.000Z",
  });
  for (const change of [
    { start_date: "2026-12-07" },
    { description: entry.description.replace("11 a.m.–2 p.m.", "TBA") },
    { description: entry.description.replace("Clovis</b>", "Visalia</b>") },
  ])
    expect(readSnowDay({ ...entry, ...change })).toBeUndefined();
});
