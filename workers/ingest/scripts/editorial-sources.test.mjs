import { test } from "node:test";
import assert from "node:assert/strict";
import { report, readLeads } from "./editorial-sources.mjs";
test("yearless nightlife posts remain leads and restrict URLs", () => {
  const [x] = readLeads(
    "encore",
    '<div class="calendar-item"><a href="javascript:alert(1)"></a><h1 class="event-item-header">NYE 2027</h1><div class="event-month">DEC</div><div class="event-date">31</div></div>',
  );
  assert.equal(x.date, "DEC 31");
  assert.equal(x.url, "https://www.clubencorefresno.com/");
});
test("separate runs, expire old leads, keep national mismatches out of the approval queue", () => {
  const card =
    '<article class="eventlist-event"><a href="/arts-calendar/show" class="eventlist-title-link">Show</a><time class="event-time" datetime="2027-01-08">7 PM</time><time class="event-time" datetime="2027-01-30">9 PM</time></article>';
  assert.equal(
    readLeads("arts", card, "2027-01-09")[0].check,
    "Verify separate performances",
  );
  assert.equal(readLeads("arts", card, "2027-02-01").length, 0);
});
test("one failure still yields the other three reports", async () => {
  const data = await report(async (url) => {
    if (url.includes("mezcal")) throw Error("HTTP 403");
    return "<div data-diy-text>2027 NEXT SHOWS! (March 1)</div>";
  });
  assert.equal(data.sources.length, 4);
  assert.equal(
    data.sources.find((s) => s.id === "mezcal").status,
    "unavailable",
  );
  assert.equal(data.sources.find((s) => s.id === "collectors").leads.length, 1);
});
