import { afterEach, expect, it, vi } from "vitest";
import {
  getCalendarMonth,
  getEventDetail,
  getEventSections,
  getHomepageCuration,
  getVenueDetail,
  listDayEvents,
  listSeriesEvents,
} from "./events.service";
import { getMockEventList } from "./events.mock";

const row = getMockEventList()[0]!;
const day = "2027-01-01";
function mock(...pages: unknown[]) {
  vi.stubEnv("VITE_API_URL", "https://api.example.test");
  const fetcher = vi.fn(async () => {
    const data = pages.shift();
    return data
      ? Response.json({ ok: true, data })
      : new Response("Unavailable", { status: 503 });
  });
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it.each([
  { status: null },
  { category: "unknown" },
  { title: null },
  { slug: " " },
  { startTs: "2027-02-30T15:00:00Z" },
  { endTs: "not-time" },
  { id: "  " },
  { tags: 42 },
])("rejects malformed later event pages %j", async (patch) => {
  mock(
    { items: [row], nextCursor: "1" },
    {
      items: [{ ...row, event: { ...row.event, ...patch } }],
      nextCursor: null,
    },
  );
  await expect(listDayEvents(day)).rejects.toThrow(/invalid event/i);
});
it.each([false, 0, "", ["2"], "1e2"])(
  "rejects an invalid general cursor %j",
  async (nextCursor) => {
    const fetcher = mock(
      { items: [row], nextCursor },
      { items: [], nextCursor: null },
    );
    await expect(listDayEvents(day)).rejects.toThrow(/cursor/i);
    expect(fetcher).toHaveBeenCalledOnce();
  },
);
it("rejects a broken series page and never returns sample events", async () => {
  mock(
    { items: [row], nextCursor: "next-page" },
    { items: [{ ...row, venue: { name: "" } }], nextCursor: null },
  );
  await expect(listSeriesEvents("fair")).rejects.toThrow(/invalid/i);
  await expect(listSeriesEvents("fair")).rejects.toThrow("503");
});
it("rejects cursor loops on series, preserving opaque cursor support", async () => {
  mock(...Array(2).fill({ items: [row], nextCursor: "next-page" }));
  await expect(listSeriesEvents("fair")).rejects.toThrow(/cursor/i);
});
it("never serves a sample detail on a real failure", async () => {
  mock();
  await expect(getEventDetail(row.event.slug)).rejects.toThrow("503");
});
it("rejects malformed schedule payloads before their renderers see them", async () => {
  const bad = { ...row, event: { ...row.event, endTs: 42 } };
  const bucket = {
    fromIso: day,
    untilIso: day,
    preview: [],
    total: -1,
    hidden: 0,
  };
  mock(
    { today: bucket, week: bucket, weekend: bucket },
    { featured: [{ item: bad }], biggestMonth: [] },
    { venue: row.venue, upcomingEvents: [bad] },
    {
      year: 2027,
      month: 1,
      days: [{ isoDate: day, preview: [bad], total: 1, hidden: 0 }],
      weeks: [],
    },
  );
  await expect(getEventSections()).rejects.toThrow(/invalid/i);
  await expect(getHomepageCuration()).rejects.toThrow(/invalid/i);
  await expect(getVenueDetail("hall")).rejects.toThrow(/invalid/i);
  await expect(getCalendarMonth(2027, 1)).rejects.toThrow(/invalid/i);
});

it("rejects a preview with unaccounted missing rows", async () => {
  const bucket = {
    fromIso: day,
    untilIso: day,
    preview: [],
    total: 5,
    hidden: 0,
  };
  mock({ today: bucket, week: bucket, weekend: bucket });
  await expect(getEventSections()).rejects.toThrow(/invalid/i);
});
it("stops pagination if a changing cursor repeatedly returns the same rows", async () => {
  const fetcher = mock(
    { items: [row], nextCursor: "1" },
    { items: [row], nextCursor: "2" },
    { items: [], nextCursor: null },
  );
  await expect(listDayEvents(day)).rejects.toThrow(/cursor/i);
  expect(fetcher).toHaveBeenCalledTimes(2);
});
