import { afterEach, expect, it, vi } from "vitest";
import { getCandidate, listCandidates, verifyAdminToken } from "./admin-api";

const item = {
  id: "a",
  title: "Concert",
  venueName: "Hall",
  source: "manual",
  status: "pending_review",
  startTs: "2027-01-15T23:00:00Z",
  normalizedEvent: {}
};
function respond(...pages: Response[]) {
  vi.stubEnv("VITE_API_URL", "https://fixture.test");
  const fetcher = vi.fn(async () => pages.shift());
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}
const ok = (data: unknown, status = 200) => Response.json({ ok: true, data }, { status });
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("rejects a failed admin HTTP status even if the body claims success", async () => {
  respond(ok({ items: [] }, 503));
  await expect(verifyAdminToken("fixture")).rejects.toMatchObject({ status: 503 });
});
it("rejects corrupted or repeated later queue pages instead of showing a partial list", async () => {
  const first = Array.from({ length: 500 }, (_, i) => ({ ...item, id: String(i) }));
  for (const bad of [null, { ...item, startTs: "invalid" }, first[0]]) {
    const fetcher = respond(ok({ items: first }), ok({ items: [bad] }));
    await expect(listCandidates("fixture", "pending_review")).rejects.toThrow(/candidate/i);
    expect(fetcher).toHaveBeenCalledTimes(2);
  }
});
it("requires the detail to match the selected candidate", async () => {
  respond(ok({ candidate: item }));
  await expect(getCandidate("fixture", "different")).rejects.toThrow(/candidate/i);
});
it("accepts a verified empty queue", async () => {
  respond(ok({ items: [] }));
  await expect(listCandidates("fixture", "pending_review")).resolves.toMatchObject({ items: [] });
});
