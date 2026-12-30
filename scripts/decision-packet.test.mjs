import assert from "node:assert/strict";
import test from "node:test";
import { summarize } from "./decision-packet.mjs";
const now = new Date("2026-12-26T14:00Z");
const a = {
  id: "abc",
  status: "pending_review",
  updated_at: "v1",
  normalized_event: {
    title: "Show",
    venueName: "Hall",
    startTs: "2027-01-01T03:00Z",
    venueLat: 36.7,
    venueLng: -119.8,
  },
};
const d = { id: "abc", action: "Add", reason: "Verified", updated_at: "v1" };
test("review covers all IDs and rechecks versions", () => {
  assert.equal(summarize([a], [d], now).counts.Add, 1);
  for (const rows of [
    [],
    [d, d],
    [{ ...d, updated_at: "stale" }],
    [{ ...d, id: "different" }],
  ])
    assert.throws(() => summarize([a], rows, now));
});
test("separates passed starts, refuses dupes, unsafe approval and matched changes", () => {
  assert.equal(
    summarize([a], [d], new Date("2027-01-01T03:00Z")).counts.Expire,
    1,
  );
  assert.throws(() =>
    summarize([a, { ...a, id: "2" }], [d, { ...d, id: "2" }], now),
  );
  for (const bad of [
    { matched_event_id: "published" },
    { status: "awaiting_enrichment" },
    { normalized_event: { ...a.normalized_event, venueLat: null } },
  ])
    assert.throws(() => summarize([{ ...a, ...bad }], [d], now));
});
