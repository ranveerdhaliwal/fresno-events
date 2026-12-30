// Public organizer pages only. Leads are evidence, never published events.
import { load } from "cheerio";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
export const sources = {
  arts: "https://www.fresnoartscouncil.org/arts-calendar",
  mezcal: "https://www.mezcalloungefresno.com/calendar",
  encore: "https://www.clubencorefresno.com/",
  collectors: "https://www.thebigfresnocardshowllc.com/",
};
const clean = (s) => s.replace(/\s+/g, " ").trim();
function link(path, base) {
  if (!path) return base;
  const u = new URL(path, base);
  return u.protocol === "https:" ? u.href : base;
}
export function readLeads(id, html, day) {
  const $ = load(html);
  const base = sources[id];
  const leads = [];
  if (id === "arts") {
    $("article.eventlist-event").each((_, el) => {
      const card = $(el);
      const title = card.find(".eventlist-title-link");
      const times = card
        .find("time[class^=event-time]")
        .map((_, t) => clean(($(t).attr("datetime") ?? "") + " " + $(t).text()))
        .get();
      const venue = card.find(".eventlist-meta-address").clone();
      const addr = venue.find("a").attr("href");
      venue.find("a").remove();
      const address = addr?.startsWith("http")
        ? new URL(addr).searchParams.get("q")
        : null;
      if (!times[0] || !title.length) return;
      const through = times.at(-1).slice(0, 10);
      if (through < day) return;
      leads.push({
        title: clean(title.text()),
        venue: clean(venue.text()),
        address,
        times,
        url: link(title.attr("href"), base),
        check:
          address && !/\b(Fresno|Clovis|Selma)\b/i.test(address)
            ? "Check region"
            : through !== times[0].slice(0, 10)
              ? "Verify separate performances"
              : "Check organizer and match slot",
      });
    });
  } else if (id === "mezcal") {
    $('[data-hook="side-by-side-item"]').each((_, el) => {
      const a = $(el).find('a[data-hook="title"]');
      if (a.length)
        leads.push({
          title: clean(a.text()),
          date: clean($(el).find('[data-hook="short-date"]').text()),
          venue: "Mezcal Lounge",
          url: link(a.attr("href"), base),
          check: "Read dated detail and confirm end after midnight",
        });
    });
  } else if (id === "encore") {
    $(".calendar-item").each((_, el) => {
      const c = $(el),
        title = clean(c.find(".event-item-header").text());
      if (title)
        leads.push({
          title,
          date: clean(
            [".event-month", ".event-date", ".event-time"]
              .map((s) => c.find(s).text())
              .join(" "),
          ),
          venue: "Club Encore",
          url: link(c.find("a[href]").attr("href"), base),
          check: "Confirm year on ticket page, admission and age",
        });
    });
  } else if (id === "collectors") {
    $("[data-diy-text]").each((_, el) => {
      const text = clean($(el).text());
      if (/^20\d\d NEXT SHOWS/i.test(text))
        leads.push({
          title: "The Big Fresno Card Show",
          date: text,
          url: base,
          check:
            "Dates only. Confirm each public session separately, never vendor times.",
        });
    });
  }
  return leads;
}
export async function report(read, now = new Date()) {
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
  }).format(now);
  return {
    checked: now.toISOString(),
    sources: await Promise.all(
      Object.entries(sources).map(async ([id, url]) => {
        try {
          const leads = readLeads(id, await read(url), day);
          return {
            id,
            url,
            status: leads.length ? "review" : "empty or format changed",
            leads,
          };
        } catch (e) {
          return {
            id,
            url,
            status: "unavailable",
            reason: e.message,
            leads: [],
          };
        }
      }),
    ),
  };
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const data = await report(async (url) => {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(15000),
      headers: {
        "User-Agent": "WhatUpFresno/1.0 (+https://whatupfresno.com/)",
      },
    });
    if (!res.ok) throw Error("HTTP " + res.status);
    return res.text();
  });
  writeFileSync(process.argv[2], JSON.stringify(data, null, 2), {
    mode: 0o600,
    flag: "wx",
  });
  for (const s of data.sources)
    console.log("[editorial]", s.id, s.status, s.leads.length, s.reason ?? "");
  console.log(
    "Review organizer results and manual social leads separately. See docs/research/2026-12-26-around-town/sources.csv",
  );
}
