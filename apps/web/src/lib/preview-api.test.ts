// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { isPagesPreview, publicApiUrl, proxyPreview } from "./preview-api";
const origin = "https://codex-fresno-discovery-6.fresno-events.pages.dev";
afterEach(() => vi.unstubAllGlobals());
it("selects only this project's subdomains and keeps production unchanged", () => {
  expect(isPagesPreview("21d61450.fresno-events.pages.dev")).toBe(true);
  for (const h of [
    "fresno-events.pages.dev",
    "whatupfresno.com",
    "localhost",
    "other.pages.dev",
    "x.fresno-events.pages.dev.example.org"
  ])
    expect(isPagesPreview(h)).toBe(false);
  expect(publicApiUrl("/events", "https://api.whatupfresno.com").href).toBe(
    "https://api.whatupfresno.com/events"
  );
  vi.stubGlobal("location", new URL(origin));
  expect(publicApiUrl("/events", "https://api.whatupfresno.com").href).toBe(origin + "/preview-api/events");
});
it("forwards only public read paths and preserves the query without credentials", async () => {
  const f = vi.fn(async (_url: URL, _opts: RequestInit) => Response.json({ ok: true }));
  vi.stubGlobal("fetch", f);
  for (const path of ["review/ops", "saves", "//example.org", "events/../review", "events/foo/bar"])
    expect((await proxyPreview(new Request(origin + "/preview-api/" + path))).status).toBe(404);
  expect((await proxyPreview(new Request("https://whatupfresno.com/preview-api/events"))).status).toBe(404);
  expect((await proxyPreview(new Request(origin + "/preview-api/events", { method: "POST" }))).status).toBe(
    405
  );
  const r = await proxyPreview(
    new Request(origin + "/preview-api/events/plan/status?ids=one", {
      headers: { cookie: "test", authorization: "test", "x-admin-token": "test" }
    })
  );
  expect(r.status).toBe(200);
  expect(f).toHaveBeenCalledTimes(1);
  const [url, opts] = f.mock.calls[0]!;
  expect(url.href).toBe("https://api.whatupfresno.com/events/plan/status?ids=one");
  expect(opts).toEqual({ redirect: "manual", headers: { Accept: "application/json" } });
});

import { readPreviewWindow } from "../services/preview-window";
import { checkSaved } from "../features/discovery/saved";
import { buildSection, type EventListItem } from "@fresno-events/shared";

it("reconstructs the full weekend when older responses stop at 50", async () => {
  const start = Date.parse("2026-12-18T08:00Z");
  const rows = Array.from(
    { length: 67 },
    (_, i) =>
      ({
        event: {
          id: String(i),
          priority: 3,
          status: "scheduled",
          startTs: new Date(start + i * 3600000).toISOString()
        }
      }) as EventListItem
  );
  const result = await readPreviewWindow(
    new Date(start),
    new Date(start + 72 * 3600000),
    async (from, until) => ({
      items: rows
        .filter((x) => +from <= Date.parse(x.event.startTs) && Date.parse(x.event.startTs) < +until)
        .slice(0, 50),
      nextCursor: null,
      generatedAt: "2026-12-14T08:00Z"
    })
  );
  expect(result.items).toEqual(rows);
  expect(buildSection(result.items, "thisWeekend", new Date("2026-12-14T18:00Z")).total).toBe(67);
});
it("checks saved slugs when the preview points to the pre-merge API", async () => {
  vi.stubEnv("VITE_API_URL", "https://api.whatupfresno.com");
  vi.stubGlobal("location", new URL(origin));
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(new Response("missing", { status: 404 }))
    .mockResolvedValueOnce(
      Response.json({
        data: {
          event: {
            id: "canonical",
            slug: "updated",
            title: "Show",
            startTs: "2027-02-06T03:30Z",
            status: "scheduled"
          }
        }
      })
    );
  vi.stubGlobal("fetch", fetcher);
  try {
    const result = await checkSaved(
      [{ id: "original", slug: "old-show", title: "Show", startTs: "2026-11-15T03:30Z" }],
      new AbortController().signal
    );
    expect(fetcher.mock.calls[1]![0].href).toBe(origin + "/preview-api/events/old-show");
    expect(result[0]).toMatchObject({
      id: "original",
      canonicalId: "canonical",
      startTs: "2027-02-06T03:30Z"
    });
  } finally {
    vi.unstubAllEnvs();
  }
});
it("rejects upstream redirects instead of passing the browser to another host", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response("{}", {
          status: 302,
          headers: { "Content-Type": "application/json", Location: "https://example.org/" }
        })
    )
  );
  const res = await proxyPreview(new Request(origin + "/preview-api/events"));
  expect(res.status).toBe(502);
  expect(res.headers.get("Location")).toBeNull();
});
