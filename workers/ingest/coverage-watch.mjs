// Public readers only. Do not import persistence, read .dev.vars or trigger promotion.
import { appendFileSync, writeFileSync } from "node:fs";
import { confirmedFree, addDaysToIsoDate, pacificStartOfDay, pacificTodayIso } from "@fresno-events/shared";
import { load } from "cheerio";
import { compare, snapshot } from "../../scripts/discovery-coverage.mjs";
import { assessSource, forwardCoverage, localDay, reconcile } from "../../scripts/forward-coverage.mjs";
import { scrape as fox } from "./src/venues/summer-fox/run.ts";
import { scrape as elbow } from "./src/venues/elbow-room/run.ts";
import { scrape as theater } from "./src/venues/good-company-players/run.ts";
import { scrape as library } from "./src/venues/fresno-library/run.ts";
import { run as tourism } from "./src/scrapers/visit-fresno-api.ts";

const today = pacificTodayIso(),
  now = new Date(),
  end = addDaysToIsoDate(today, 45);
const userAgent = "WhatUpFresno/1.0 (+https://whatupfresno.com/)";
const output = process.argv[2];
if (!output) throw Error("Pass an output JSON path");
async function read(url) {
  const response = await fetch(url, {
    headers: { "User-Agent": userAgent },
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw Error("HTTP " + response.status);
  return response;
}
async function published() {
  const url = new URL("https://api.whatupfresno.com/events");
  url.search = new URLSearchParams({
    from: pacificStartOfDay(today).toISOString(),
    until: new Date(+pacificStartOfDay(end) - 1).toISOString(),
    limit: "50"
  });
  const ids = new Set(),
    items = [];
  for (let page = 0; page < 40; page++) {
    const { data } = await (await read(url)).json();
    for (const { event, venue } of data.items) {
      if (!event.id || ids.has(event.id) || !Number.isFinite(Date.parse(event.startTs)))
        throw Error("Invalid public page or repeated ID");
      ids.add(event.id);
      items.push({ ...event, venueName: venue?.name, venueCity: venue?.city });
    }
    if (data.nextCursor == null) return items;
    url.searchParams.set("cursor", data.nextCursor);
  }
  throw Error("Public pagination incomplete");
}
const rows = await published();
const report = {
  generatedAt: now.toISOString(),
  forward: forwardCoverage(rows, today),
  sources: {}
};
const leads = [];
const readers = { fox, elbow, theater, library, tourism };
await Promise.all(
  Object.entries(readers).map(async ([source, reader]) => {
    try {
      const result = await reader({
        now,
        runId: "read-only",
        secrets: {},
        userAgent,
        signal: AbortSignal.timeout(75000)
      });
      const events = result.events.filter((x) => localDay(x.startTs) >= today && localDay(x.startTs) < end);
      report.sources[source] = assessSource({ ...result, events }, rows);
      leads.push(...events);
    } catch {
      report.sources[source] = { status: "unknown" };
    }
  })
);
report.overlap = reconcile(leads);
try {
  const feed = snapshot(await (await read("https://heyfresno.com/events.json")).json());
  if (!feed.some((x) => x.localDate >= today)) throw Error("stale feed");
  const result = compare(
    feed.filter((x) => x.localDate >= today && x.localDate < addDaysToIsoDate(today, 28)),
    rows.map((x) => ({
      id: x.id,
      status: x.status,
      title: x.title,
      start_ts: x.startTs,
      venues: { name: x.venueName },
      external_url: x.externalUrl,
      ticket_url: x.ticketUrl,
      slug: x.slug
    })),
    [],
    { today }
  );
  report.hey = {
    status: "ok",
    counts: result.counts,
    check: result.results.filter((x) => !["covered", "outside", "civic"].includes(x.result))
  };
} catch {
  report.hey = { status: "unknown" };
}
try {
  const url = "https://www.fresnoartmuseum.org/exhibitions/current-exhibitions";
  const $ = load(await (await read(url)).text());
  const exhibits = $(".upcoming-current-exhibits-slide__details")
    .toArray()
    .map((el) => ({
      title: $(el).find("h3").text().trim(),
      range: $(el).find(".upcoming-current-exhibits-slide__dates").text().trim()
    }))
    .filter((x) => x.title && /\d{4}/.test(x.range));
  report.museum = {
    url,
    exhibits,
    status: exhibits.length ? "review hours" : "unknown"
  };
} catch {
  report.museum = { status: "unknown" };
}
// Only approved public listings can enter this draft. A person selects and sends any final picks.
const weekday = new Date(today + "T12:00:00Z").getUTCDay();
const friday = addDaysToIsoDate(today, weekday === 0 ? -2 : weekday === 6 ? -1 : 5 - weekday);
const picks = new Map();
for (const x of rows
  .filter(
    (x) =>
      x.status === "scheduled" &&
      Date.parse(x.startTs) > +now &&
      localDay(x.startTs) >= friday &&
      localDay(x.startTs) < addDaysToIsoDate(friday, 3) &&
      x.slug
  )
  .sort(
    (a, b) => Number(confirmedFree(b)) - Number(confirmedFree(a)) || (a.priority ?? 5) - (b.priority ?? 5)
  )) {
  if (!picks.has(x.category))
    picks.set(x.category, {
      title: x.title,
      venue: x.venueName,
      start: x.startTs,
      free: confirmedFree(x),
      link: "https://whatupfresno.com/event/" + x.slug
    });
}
report.weekendDraft = [...picks.values()].slice(0, 6);
writeFileSync(output, JSON.stringify(report, null, 2) + "\n", { mode: 0o600 });
const summary = Object.entries({
  ...report.sources,
  museum: report.museum,
  hey: report.hey
}).map(([name, x]) => [name, x.status, x.gaps?.length]);
console.log(
  "Published starts",
  report.forward.windows.map((w) => [w.days, w.starts]),
  "Check horizons",
  report.forward.sources.filter((x) => x.check),
  "Sources",
  summary
);
if (summary.some(([, status]) => status === "unknown")) process.exitCode = 1;

if (process.env.GITHUB_STEP_SUMMARY) {
  const lines = [
    "## Public event coverage · " + today,
    "",
    "| Horizon | Published Fresno and Clovis starts |",
    "|---|---:|",
    ...report.forward.windows.map((w) => "| " + w.days + " days | " + w.starts + " |"),
    "",
    ...report.forward.sources
      .filter((s) => s.check)
      .map((s) => "- Check " + s.source + " · last start " + (s.last ?? "unknown")),
    "",
    "| Reader | Status | Unmatched raw listings |",
    "|---|---|---:|",
    ...summary.map(([s, status, gaps]) => "| " + s + " | " + status + " | " + (gaps ?? "—") + " |"),
    "",
    "Download the coverage artifact for source comparisons and the weekend preview. Review previous holds before adding anything."
  ];
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n");
}
