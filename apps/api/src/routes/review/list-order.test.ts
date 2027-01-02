import { afterEach, expect, it, vi } from "vitest";

import { reviewRoute } from "./index";

afterEach(() => vi.unstubAllGlobals());

it.each([
  ["pending_review", "created_at"],
  ["approved", "reviewed_at"]
])("breaks timestamp ties across %s candidate pages", async (status, column) => {
  const queries: URL[] = [];
  vi.stubGlobal("fetch", async (input: string) => {
    queries.push(new URL(input));
    return Response.json([]);
  });
  for (const offset of [0, 500]) {
    const response = await reviewRoute.request(
      "/candidates?status=" + status + "&limit=500&offset=" + offset,
      { headers: { "x-admin-token": "local-fixture" } },
      {
        ADMIN_REVIEW_TOKEN: "local-fixture",
        SUPABASE_URL: "https://fixture.test",
        SUPABASE_SERVICE_ROLE_KEY: "fixture"
      }
    );
    expect(response.status).toBe(200);
  }
  expect(queries.map((url) => url.searchParams.get("offset"))).toEqual(["0", "500"]);
  for (const url of queries) {
    expect(url.searchParams.get("order")).toBe(column + ".desc,id.asc");
  }
});
