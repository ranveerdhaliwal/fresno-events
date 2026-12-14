import { test } from "node:test";
import assert from "node:assert/strict";
import { compare, snapshot } from "./discovery-coverage.mjs";
const x = {
  id: "one",
  localDate: "2027-02-05",
  start: "2027-02-06T03:30:00Z",
  towns: ["fresno"],
  venue: "Warnors Theatre",
  title: "Tig Notaro",
  url: "https://venue.example/tig",
  status: "active",
  description: "excluded"
};
const e = {
  id: "e",
  start_ts: "2026-11-15T03:30:00Z",
  title: x.title,
  external_url: x.url,
  status: "scheduled"
};
const opt = { today: "2027-02-01" };
test("validates feed identity, Pacific date and strips non-factual fields", () => {
  assert.throws(() => snapshot([x, x]));
  assert.throws(() => snapshot([{ ...x, localDate: "2027-02-06" }]));
  assert.equal(snapshot([x])[0].description, undefined);
});
test("finds old publications, preserves decisions and is repeatable", () => {
  const input = snapshot([x]);
  const result = compare(input, [e], [], opt);
  assert.equal(result.counts.reschedule, 1);
  assert.deepEqual(compare(input, [e], [], opt), result);
  assert.equal(
    compare(input, [], [{ ...e, status: "rejected", start_ts: x.start, venue_name: x.venue }], opt).counts
      .queued,
    1
  );
  assert.equal(compare(input, [], [], { ...opt, holds: [{ feedId: x.id }] }).counts.held, 1);
  assert.equal(
    compare(input, [{ ...e, start_ts: x.start, venues: { name: x.venue } }], [], opt).counts.covered,
    1
  );
  assert.equal(
    compare([], [e], [{ ...e, matched_event_id: e.id, start_ts: x.start, status: "approved" }], opt)
      .linkedMoves.length,
    1
  );
});
