// @vitest-environment node
import { afterEach, it, expect, vi } from "vitest";
import { planIds, resolvePlan } from "./plan-events";
const a = "ba3616be-2f38-48f3-804c-4adeeefad2b7",
  b = "ba3616be-2f38-48f3-804c-4adeeefad2b8";
afterEach(() => vi.unstubAllGlobals());
it("rejects malformed saved IDs", () => {
  expect(planIds(a + ",bad")).toBeNull();
  expect(planIds(a + "," + a)).toEqual([a]);
});
it("resolves a merged ID and withholds cancelled listing details", async () => {
  const env = { SUPABASE_URL: "https://database.test", SUPABASE_SERVICE_ROLE_KEY: "test" } as never;
  const f = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json([{ id: a, status: "superseded", source_refs: { canonical_event_id: b } }])
    )
    .mockResolvedValueOnce(
      Response.json([
        { id: b, status: "scheduled", title: "Show", slug: "show", start_ts: "2027-01-01T23:00:00Z" }
      ])
    )
    .mockResolvedValueOnce(Response.json([{ id: b, status: "cancelled", title: "Private" }]));
  vi.stubGlobal("fetch", f);
  expect(await resolvePlan(env, [a])).toEqual([
    {
      id: a,
      canonicalId: b,
      status: "scheduled",
      title: "Show",
      slug: "show",
      startTs: "2027-01-01T23:00:00Z"
    }
  ]);
  expect(await resolvePlan(env, [b])).toEqual([{ id: b, status: "cancelled" }]);
});
