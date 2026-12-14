// Advisory only. Never forward internal auth headers or follow URLs in the feed.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
const url = "https://heyfresno.com/events.json";
const pacific = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});
const day = (ts) => pacific.format(new Date(ts));
const sha = (value) => createHash("sha256").update(value).digest("hex");
const clean = (s) =>
  (s || "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const tokens = (s) =>
  new Set(
    clean(s)
      .split(" ")
      .filter(
        (w) =>
          w.length > 1 &&
          !["the", "in", "of", "fresno", "clovis", "at", "and", "live", "2026", "2027"].includes(w)
      )
  );
function overlap(a, b) {
  const common = [...a].filter((x) => b.has(x)).length;
  return common / Math.max(1, a.size + b.size - common);
}
function source(link) {
  try {
    const u = new URL(link);
    if (!["http:", "https:"].includes(u.protocol) || u.username || u.password) return "";
    return u.hostname.replace(/^(www|ww1)\./, "") + u.pathname.replace(/\/$/, "") + u.search;
  } catch {
    return "";
  }
}
export function snapshot(rows) {
  if (!Array.isArray(rows) || !rows.length || new Set(rows.map((x) => x.id)).size !== rows.length)
    throw Error("Empty feed or duplicate IDs");
  return rows.map((x) => {
    if (
      ![x.id, x.title, x.localDate, x.start, x.venue, x.status].every(
        (v) => typeof v === "string" && v.trim()
      ) ||
      !source(x.url) ||
      !Array.isArray(x.towns) ||
      !Number.isFinite(Date.parse(x.start)) ||
      day(x.start) !== x.localDate ||
      !["active", "cancelled", "sold_out"].includes(x.status)
    )
      throw Error("Unexpected feed schema or date");
    const { id, title, localDate, start, venue, towns, status, url, all_day, is_free, approx, runsThrough } =
      x;
    return { id, title, localDate, start, venue, towns, status, url, all_day, is_free, approx, runsThrough };
  });
}

const actions = {
  civic: "Separate civic queue. Decide editorial scope before considering publication",
  lead: "Verify organizer date, address, price and booking link before creating a candidate",
  check: "Compare showtimes and branch with organizer before matching",
  reschedule: "Check ticket identity and original date. Correct the canonical event if confirmed",
  covered: "Keep publication",
  held: "Keep editorial hold until organizer confirms",
  queued: "Review existing candidate and retain prior decisions",
  status: "Check status with organizer before changing visibility",
  future: "Recheck when within 28 days",
  outside: "Outside Fresno/Clovis pilot"
};
export function compare(
  rows,
  events,
  candidates,
  { today = day(Date.now()), previous = [], holds = [] } = {}
) {
  const old = new Map(previous.map((x) => [x.id, x]));
  const held = new Map(holds.map((x) => [x.feedId, x.reason]));
  const dates = new Map(),
    identities = new Map(),
    byId = new Map(events.map((e) => [e.id, e]));
  const append = (map, key, x) => {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(x);
  };
  const linkedMoves = [];
  for (const row of [...events, ...candidates]) {
    if (!Number.isFinite(Date.parse(row.start_ts))) continue;
    const date = day(row.start_ts);
    const item = {
      row,
      date,
      title: tokens(row.title),
      venue: tokens(row.venues?.name ?? row.venue_name),
      links: [row.ticket_url, row.source_url, row.external_url].map(source).filter(Boolean)
    };
    append(dates, date, item);
    for (const key of item.links) append(identities, key, item);
    if (row.source_event_id?.startsWith("hf-verified:"))
      append(identities, row.source_event_id.split(":")[1], item);
    const pub = byId.get(row.matched_event_id);
    if (
      pub &&
      (date >= today || day(pub.start_ts) >= today) &&
      row.status === "approved" &&
      pub.status === "scheduled" &&
      day(pub.start_ts) !== date
    )
      linkedMoves.push({
        candidate: row.id,
        event: pub.id,
        date,
        published: day(pub.start_ts),
        source: row.source_url,
        action: actions.reschedule
      });
  }
  const counts = {},
    pilots = {},
    results = [];
  for (const x of rows) {
    const link = source(x.url);
    const days = (Date.parse(x.localDate) - Date.parse(today)) / 86400000;
    const prior = old.get(x.id);
    const changes = prior
      ? Object.keys(x).filter((k) => JSON.stringify(prior[k]) !== JSON.stringify(x[k]))
      : [];
    const direct = identities.get(x.id) ?? [];
    const same = dates.get(x.localDate) ?? [];
    const matches = same
      .map((m) => {
        const title = overlap(tokens(x.title), m.title),
          venue = overlap(tokens(x.venue), m.venue);
        const exact = Date.parse(m.row.start_ts) === Date.parse(x.start) && !x.all_day;
        return {
          m,
          score: Math.round(
            60 * title + 20 * venue + 10 * Number(exact) + 10 * Number(m.links.includes(link))
          )
        };
      })
      .filter((y) => y.score >= 40)
      .sort((a, b) => b.score - a.score);
    const moved = (identities.get(link) ?? []).filter(
      (y) => y.date !== x.localDate && overlap(tokens(x.title), y.title) >= 0.6
    );
    const stable =
      direct.find((m) => m.date === x.localDate && Date.parse(m.row.start_ts) === Date.parse(x.start)) ??
      direct.find((m) => m.date === x.localDate);
    const top = matches[0];
    const alternative = events.find(
      (e) =>
        e.slug?.startsWith(clean(x.title).replaceAll(" ", "-") + "-") &&
        Date.parse(x.start) === Date.parse(e.start_ts)
    );
    const related = events.find(
      (e) =>
        clean(e.title) === clean(x.title) &&
        Math.abs(Date.parse(x.start) - Date.parse(e.start_ts)) < 2 * 86400000
    );
    const best =
      stable ??
      top?.m ??
      direct[0] ??
      (alternative || related
        ? { row: alternative ?? related, date: x.localDate }
        : moved.find((m) => Math.abs(Date.parse(m.date) - Date.parse(x.localDate)) < 180 * 86400000));
    const target = best?.row;
    const published = byId.get(target?.matched_event_id ?? target?.id);
    let result = "lead";
    if (!x.towns.some((t) => ["fresno", "clovis"].includes(t))) result = "outside";
    else if (held.has(x.id)) result = "held";
    else if (x.status !== "active") result = "status";
    else if (!stable && !top && !direct.length && (alternative || related)) result = "check";
    else if (
      changes.includes("localDate") ||
      (best && best.date !== x.localDate) ||
      (published && day(published.start_ts) !== x.localDate)
    )
      result = "reschedule";
    else if (target) {
      if (
        !stable &&
        (top.score < 65 ||
          x.all_day ||
          Date.parse(target.start_ts) !== Date.parse(x.start) ||
          matches.some(
            (y) =>
              y !== top &&
              y.score === top.score &&
              (y.m.row.matched_event_id ?? y.m.row.id) !== (target.matched_event_id ?? target.id)
          ))
      )
        result = "check";
      else if (!published) result = "queued";
      else if (published.status !== "scheduled") result = "status";
      else if (!x.all_day && Date.parse(published.start_ts) !== Date.parse(x.start)) result = "check";
      else result = "covered";
    } else if (
      /civicclerk|legistar|fresnounified|city council|planning commission|public hearing|board of commissioners|water and sewer|valley air district/i.test(
        link + " " + x.title
      )
    )
      result = "civic";
    else if (days >= 28 || days < 0) result = "future";
    const host = link.split("/")[0];
    const pilot = [
      "ticketor.com",
      "runsignup.com",
      "summerfoxbrewing.com",
      "gazebogardens1922.com",
      "oldtownclovis.org",
      "valleyhistory.org"
    ].find((s) => host === s || host.endsWith("." + s));
    if (pilot && result !== "outside") {
      const p = (pilots[pilot] ??= {});
      p[result] = (p[result] ?? 0) + 1;
    }
    counts[result] = (counts[result] ?? 0) + 1;
    results.push({
      id: x.id,
      date: x.localDate,
      start: x.all_day ? null : x.start,
      title: x.title,
      venue: x.venue,
      source: x.url,
      status: x.status,
      result,
      action: held.get(x.id) ?? actions[result],
      priority: days >= 0 && days < 14 ? "fortnight" : days >= 14 && days < 28 ? "month" : "later",
      changed: changes,
      firstSeen: !prior,
      verifyPin: !!x.approx,
      verifyPrice: !x.is_free,
      run: x.runsThrough,
      matched: target?.id,
      existingStatus: target?.status,
      canonical: published?.id,
      existingStart: published?.start_ts ?? target?.start_ts,
      alternatives: matches.slice(0, 3).map((y) => y.m.row.id)
    });
  }
  return {
    counts,
    pilots,
    linkedMoves,
    results: results.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
  };
}

export function coverage(dir, events, getCandidates, holds) {
  const latest = path.join(dir, "heyfresno-last.json");
  const previous = fs.existsSync(latest) ? JSON.parse(fs.readFileSync(latest, "utf8")) : { rows: [] };
  const fetchedAt = new Date().toISOString();
  const args = [
    "-q",
    "-sS",
    "--max-time",
    "20",
    "--max-filesize",
    "8000000",
    "--include",
    "--suppress-connect-headers",
    "-A",
    "WhatUpFresno/1.0 (+https://whatupfresno.com/)"
  ];
  if (previous.etag && /^(W\/)?"[^"\r\n]+"$/.test(previous.etag))
    args.push("-H", "If-None-Match: " + previous.etag);
  const response = spawnSync("curl", [...args, url], { encoding: "utf8", maxBuffer: 8200000 });
  if (response.status !== 0) throw Error("Feed fetch failed");
  const end = response.stdout.indexOf("\r\n\r\n"),
    headers = response.stdout.slice(0, end);
  const status = Number(headers.split(" ")[1]);
  const body = response.stdout.slice(end + 4);
  if (![200, 304].includes(status) || end === -1 || (status === 304 && !previous.rows.length))
    throw Error("Feed HTTP " + status);
  const rows = status === 304 ? previous.rows : snapshot(JSON.parse(body));
  const hash = status === 304 ? previous.hash : sha(body);
  const etag = headers.match(/^etag:\s*(.+)$/im)?.[1].trim() ?? (status === 304 ? previous.etag : null);
  const today = day(fetchedAt);
  if (
    !rows.some((x) => x.localDate >= today) ||
    (previous.rows.length &&
      (rows.length < previous.rows.length * 0.65 || rows.length > previous.rows.length * 1.6))
  )
    throw Error("Stale or unusually changed feed, inspect before accepting a new baseline");
  const report = compare(rows, events, getCandidates(), { today, previous: previous.rows, holds });
  const seasonal = ["christmas", "hmong new year", "big fresno fair"].map((name) => {
    const dates = [
      ...new Set(
        events
          .filter((e) => clean(e.title).includes(name) && day(e.start_ts) >= today)
          .map((e) => day(e.start_ts))
      )
    ].sort();
    const days = (Date.parse(dates[0]) - Date.parse(today)) / 86400000;
    return {
      name,
      next: dates[0] ?? null,
      window: [7, 30, 60, 90].find((n) => days <= n) ?? null,
      action: dates.length
        ? "Verify holiday exceptions and individual performances"
        : "Check organizer announcement calendar"
    };
  });
  const current = { url, fetchedAt, etag, hash };
  const temp = latest + "." + process.pid;
  fs.writeFileSync(temp, JSON.stringify({ ...current, rows }));
  fs.renameSync(temp, latest);
  const removed = previous.rows.filter((x) => !rows.some((y) => y.id === x.id)).map((x) => x.id);
  return { ...current, status: "review", size: rows.length, removed, seasonal, ...report };
}
