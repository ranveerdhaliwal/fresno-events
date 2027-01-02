import { afterEach, expect, it, vi } from "vitest";
import { getEventSections, getHomepageCuration, listDayEvents } from "./events.service";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("never replaces scheduled events or featured picks with samples during a real outage", async () => {
  vi.stubEnv("VITE_API_URL", "https://api.example.test");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("unavailable", { status: 503 }))
  );
  await expect(getHomepageCuration()).rejects.toThrow("503");
  expect(fetch).toHaveBeenCalledOnce();
  await expect(getEventSections()).rejects.toThrow("503");
  await expect(listDayEvents("2026-03-08")).rejects.toThrow("503");
});

it("rejects malformed section buckets before rendering the schedule", async () => {
  vi.stubEnv("VITE_API_URL", "https://api.example.test");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ ok: true, data: { today: {} } }))
  );
  await expect(getEventSections()).rejects.toThrow(/section/i);
});

it.each(["not a date", null, 0])("rejects an invalid day start %s even on a later page", async (startTs) => {
  vi.stubEnv("VITE_API_URL", "https://api.example.test");
  const row = {
    event: {
      id: "a",
      title: "Show",
      status: "scheduled",
      category: "music",
      slug: "show",
      startTs: "2026-03-08T17:00:00Z"
    },
    venue: { id: "v", slug: "hall", name: "Hall" }
  };
  const page = (items: unknown[], nextCursor: string | null) =>
    Response.json({ ok: true, data: { items, nextCursor } });
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(page([row], "1"))
      .mockResolvedValueOnce(page([{ ...row, event: { ...row.event, id: "b", startTs } }], null))
      .mockResolvedValueOnce(page([row], null))
  );
  await expect(listDayEvents("2026-03-08")).rejects.toThrow(/invalid event/i);
  await expect(listDayEvents("2026-03-08")).resolves.toMatchObject({ items: [row] });
});

it("rejects invalid preview rows before they can be filtered into an empty day", async () => {
  vi.stubGlobal("location", {
    hostname: "local-test.fresno-events.pages.dev",
    origin: "https://local-test.fresno-events.pages.dev"
  });
  vi.stubEnv("VITE_API_URL", "https://api.example.test");
  const event = { id: "bad", title: "Show", status: "scheduled", category: "music", slug: "show", startTs: "invalid" };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        ok: true,
        data: { items: [{ event, venue: { id: "v", slug: "hall", name: "Hall" } }], nextCursor: null }
      })
    )
  );
  await expect(listDayEvents("2026-03-08")).rejects.toThrow(/invalid event/i);
});
