import test from "node:test";
import assert from "node:assert/strict";
import { forwardCoverage, assessSource, reconcile } from "./forward-coverage.mjs";
const row = {
  id: "1",
  title: "Backyard 101 – Trivia",
  startTs: "2027-01-01T03:00:00Z",
  venueName: "The Backyard",
  venueCity: "Fresno",
  source: "api:fresno-library",
  category: "community",
  externalUrl: "https://example.org/calendar"
};
test("uses Pacific dates, local venues and an exclusive seven-day boundary", () => {
  const result = forwardCoverage(
    [row, { ...row, venueCity: "Merced" }, { ...row, startTs: "2027-01-07T08:00:00Z" }],
    "2026-12-31"
  );
  assert.deepEqual(
    result.windows.map((x) => x.starts),
    [1, 2, 2]
  );
  assert.equal(result.windows[0].byDay["2026-12-31"], 1);
  assert.deepEqual(
    result.sources.map((x) => x.daysAhead),
    [7, null]
  );
});
test("keeps separate venues and showtimes even when a URL is reused", () => {
  const other = { ...row, id: "2", title: "Backyard101 Trivia" };
  assert.equal(reconcile([row, other]).length, 1);
  for (const diff of [
    { venueCity: "Clovis" },
    { startTs: "2027-01-01T04:00:00Z" },
    { title: "Dance night" },
    { matchedEventId: "1" }
  ])
    assert.deepEqual(reconcile([row, { ...other, ...diff }]), []);
});
test("never treats a partial calendar as complete", () => {
  const report = assessSource({ events: [row, { ...row, venueCity: "Clovis" }], errors: [{}] }, [row]);
  assert.equal(report.status, "unknown");
  assert.equal(report.covered, 1);
  assert.equal(report.gaps.length, 1);
});
test("finds a syndicated branch event by its exact LibCal ID, never by a shared calendar homepage", () => {
  const a = { ...row, externalUrl: "https://fresnolibrary.libcal.com/event/123" };
  const b = { ...row, id: "b", venueName: "Short library name", title: "Trivia", ticketUrl: a.externalUrl };
  assert.equal(reconcile([a, b]).length, 1);
  assert.equal(reconcile([a, { ...b, ticketUrl: a.externalUrl + "4" }]).length, 0);
});
