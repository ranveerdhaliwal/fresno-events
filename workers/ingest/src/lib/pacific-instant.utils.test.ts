import { expect, it } from "vitest";
import { instantFromPacificLocal } from "./pacific-instant.utils";

it.each<[string, string, string | null]>([
  ["1880-01-05", "12:00", "1880-01-05T19:53:00.000Z"],
  ["2026-03-08", "01:30", "2026-03-08T09:30:00.000Z"],
  ["2026-03-08", "02:30", null],
  ["2026-03-08", "03:30", "2026-03-08T10:30:00.000Z"],
  ["2026-11-01", "01:30", "2026-11-01T08:30:00.000Z"],
  ["2026-11-01", "02:30", "2026-11-01T10:30:00.000Z"],
  ["2026-11-17", "23:59", "2026-11-18T07:59:00.000Z"],
  ["2026-02-30", "12:00", null]
])("converts %s %s using Pacific civil time", (date, time, expected) => {
  expect(instantFromPacificLocal(date, time)).toBe(expected);
});
