// Editorial evidence only. A common calendar URL never establishes identity.
const pacific = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});
export const localDay = (ts) => pacific.format(new Date(ts));
const distance = (date, today) => (Date.parse(date) - Date.parse(today)) / 86400000;
const name = (s) =>
  String(s ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
function counts(list, field) {
  const counts = {};
  for (const row of list) {
    const key = row[field] || "unknown";
    counts[key] = (Object.hasOwn(counts, key) ? counts[key] : 0) + 1;
  }
  return counts;
}
export function forwardCoverage(rows, today = localDay(Date.now())) {
  const dates = rows
    .filter((x) => Number.isFinite(Date.parse(x.startTs)) && ["fresno", "clovis"].includes(name(x.venueCity)))
    .map((x) => ({ ...x, day: localDay(x.startTs) }))
    .filter((x) => distance(x.day, today) >= 0);
  const windows = [7, 14, 28].map((days) => {
    const group = dates.filter((x) => distance(x.day, today) < days);
    return {
      days,
      starts: group.length,
      byCity: counts(group, "venueCity"),
      byCategory: counts(group, "category"),
      byDay: counts(group, "day")
    };
  });
  const sources = ["api:fresno-library", "api:visitfresnocounty"].map((source) => {
    const last =
      dates
        .filter((x) => x.source === source)
        .map((x) => x.day)
        .sort()
        .at(-1) ?? null;
    const daysAhead = last ? distance(last, today) : null;
    return {
      source,
      last,
      daysAhead,
      check: daysAhead === null || daysAhead < 21
    };
  });
  return { today, windows, sources };
}
const evidence = (x) => ({
  id: x.id,
  source: x.source,
  title: x.title,
  venue: x.venueName,
  time: x.startTs,
  url: x.externalUrl,
  ticket: x.ticketUrl
});
const compact = (s) => name(s).replaceAll(" ", "");
function libraryId(x) {
  return [x.externalUrl, x.ticketUrl]
    .map((u) => /^https:\/\/fresnolibrary\.libcal\.com\/event\/(\d+)(?:[/?#]|$)/i.exec(u)?.[1])
    .find(Boolean);
}
function related(a, b) {
  const x = compact(a),
    y = compact(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const short = x.length < y.length ? x : y,
    long = x.length < y.length ? y : x;
  return short.length >= 9 && long.includes(short);
}
export function reconcile(rows) {
  const slots = new Map(),
    pairs = [];
  for (const row of rows) {
    if (!row?.venueName || !row.title || !Number.isFinite(Date.parse(row.startTs))) continue;
    const key = Date.parse(row.startTs);
    const group = slots.get(key) ?? [];
    for (const other of group) {
      if ((other.id && row.matchedEventId === other.id) || (row.id && other.matchedEventId === row.id))
        continue;
      if (row.venueCity && other.venueCity && name(row.venueCity) !== name(other.venueCity)) continue;
      if (
        !(libraryId(row) && libraryId(row) === libraryId(other)) &&
        (!related(row.venueName, other.venueName) || !related(row.title, other.title))
      )
        continue;
      const exact =
        compact(row.title) === compact(other.title) && compact(row.venueName) === compact(other.venueName);
      pairs.push({
        action: exact ? "Check for existing slot" : "Compare title, branch and ticket options",
        records: [evidence(other), evidence(row)]
      });
    }
    group.push(row);
    slots.set(key, group);
  }
  return pairs;
}
export function assessSource(result, publicRows) {
  const listed = result.events.filter((x) => ["fresno", "clovis"].includes(name(x.venueCity)));
  const report = {
    status: result.errors.length ? "unknown" : listed.length ? "ok" : "empty",
    received: result.events.length,
    errors: result.errors.length,
    gaps: [],
    check: [],
    covered: 0
  };
  const published = new Map();
  for (const row of publicRows) {
    const time = Date.parse(row.startTs);
    if (!published.has(time)) published.set(time, []);
    published.get(time).push(row);
  }
  for (const x of listed) {
    const peers = published.get(Date.parse(x.startTs)) ?? [];
    const matches = peers.filter(
      (p) =>
        name(p.venueCity) === name(x.venueCity) &&
        related(p.venueName, x.venueName) &&
        related(p.title, x.title)
    );
    if (
      matches.length === 1 &&
      compact(matches[0].title) === compact(x.title) &&
      compact(matches[0].venueName) === compact(x.venueName)
    )
      report.covered++;
    else if (matches.length)
      report.check.push({
        listing: evidence(x),
        possible: matches.map(evidence)
      });
    else report.gaps.push(evidence(x));
  }
  return report;
}
