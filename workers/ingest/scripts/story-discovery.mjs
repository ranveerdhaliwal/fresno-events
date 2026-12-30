// Metadata only. Never follow a story link, submit an event or publish a draft.
import { createHash } from "node:crypto";
import { load } from "cheerio";

export const feeds = [
  ["GV Wire · business", "https://gvwire.com/category/business/feed/"],
  ["GV Wire · local", "https://gvwire.com/category/local/feed/"],
  ["GV Wire · food", "https://gvwire.com/category/food/feed/"],
  [
    "Business Journal · retail",
    "https://thebusinessjournal.com/news/retail/feed/",
  ],
  [
    "Business Journal · property",
    "https://thebusinessjournal.com/news/real-estate/feed/",
  ],
  ["Fresnoland", "https://fresnoland.org/feed/"],
  [
    "Fresnoland · development",
    "https://fresnoland.org/category/development/feed/",
  ],
  ["ABC30", "https://abc30.com/feed/"],
  ["The Munro Review", "https://munroreview.com/feed/"],
  ["Daily Fresno", "https://dailyfresno.com/news", "cards"],
].map(([name, url, format]) => ({ name, url, format }));

const clean = (s) => s.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim();
const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Los_Angeles",
});
export const pacificDay = (date) => dayFormat.format(date);
function validDay(s) {
  return (
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().startsWith(s)
  );
}
function canonical(link, base) {
  if (!link || (base && !/^(?:https:\/\/|\/[^/])/i.test(link))) return;
  const url = URL.parse(link, base);
  if (
    !url ||
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port
  )
    return;
  if (
    base &&
    url.hostname.replace(/^www\./, "") !==
      new URL(base).hostname.replace(/^www\./, "")
  )
    return;
  for (const key of [...url.searchParams.keys()])
    if (/^(utm_|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key);
  url.hash = "";
  return url.href;
}

function parse(feed, body, now) {
  if (feed.format === "cards") {
    const $ = load(body);
    return $("a[href^='/news/']")
      .toArray()
      .map((el) => {
        const a = $(el),
          path = a.attr("href");
        a.find('[aria-hidden="true"]').remove();
        return {
          title: clean(a.find(".gv-story__title").text()),
          hint: clean(a.find(".gv-story__dek").text()),
          day: path.split("/")[2],
          url: canonical(path, feed.url),
        };
      });
  }
  const $ = load(body, { xml: true });
  return $("channel > item")
    .toArray()
    .map((el) => {
      const field = (name) => clean($(el).children(name).first().text());
      const date = Date.parse(field("pubDate"));
      const link = field("link"),
        target = URL.parse(link);
      if (
        target?.protocol === "https:" &&
        target.hostname.replace(/^www\./, "") !==
          new URL(feed.url).hostname.replace(/^www\./, "")
      )
        return { external: true };
      const hint = load(field("description").slice(0, 2500))
        .root()
        .text()
        .split("The post ")[0];
      return {
        title: field("title"),
        hint: clean(hint),
        day: date <= now.getTime() ? pacificDay(date) : null,
        url: canonical(link, feed.url),
      };
    });
}

const local =
  /\b(fresno|clovis|fig garden|tower district|river park shopping center|chukchansi park|woodward park|save mart center|central california food bank|old town clovis|herndon (?:avenue|and)|art\s?hop|CMAC|fulton street|fashion fair mall|van ness boulevard|forestiere underground gardens)\b/i;
const sensitive =
  /\b(arrest\w*|shoot\w*|homicide|murder\w*|killed|dies|death|crash\w*|suspect\w*|fatal\w*|crime|stabbing|assault\w*|injur\w*|abuse|missing child|scam\w*|bankrupt\w*|layoffs?|cut [\d,]+ jobs|job cuts?|shelter beds?|house fire|domestic violence|embezzl\w*|victims?|fire destroys)\b/i;
const uncertain =
  /\b(cleared (?:the )?way|could|may(?! \d)|might|rumou?rs?|talks|reportedly|reports say|expected|propos\w*|source[s]? (?:say|told)|won.t name|unconfirmed)\b|\?/i;
const opening =
  /\b(open(?:s|ed|ing)(?! up\b)|to open|reopen\w*|clos(?:es|ed|ing|ure)|debuts?|to bring|new location|coming to|cleared (?:the )?way|breaks ground|moves? (?:to|into)|expands? to|launch\w*|coming soon|arrives?|coming back)\b/i;
const closing =
  /\b(to close|closing|shuts? down|goes out of business|last day|closes|closure)\b/i;
const people =
  /\b(butcher|baker|muralist|craftsman|artisans?|viral|creator|food bank|local artist|volunteers?|street performer|woodworker|sculptor)\b/i;
const topics = [
  [
    "Openings",
    /\b(store|shop|retail|grocery|grocer|retailer|supermarket|mall|shopping center|national chains|outlet)\b/i,
    "Check the business announcement and city record separately for tenant, location and opening date.",
  ],
  [
    "Food",
    /\b(food|butcher|chef|restaurant|eatery|bar|brewery|cocktail|caf[eé]|bakery|kitchen|dining|coffee|farmers.? market|tacos?|pizza|menu)\b/i,
    "Verify the address, public hours and what changed with the owner or market.",
  ],
  [
    "City",
    /\b(road|avenue|traffic|park|trail|transit|city hall|council|housing|construction|development|rezone|bridge|library|airport|downtown|project|mobile health|public services)\b/i,
    "Check the city record for the actual vote, impact area and effective date.",
  ],
  [
    "Culture",
    /\b(museum|art|music|concert|theat\w*|festival|gallery|mural|dance|fair|art\s?hop|CMAC|exhibit\w*|show|nightlife|film|movie)\b/i,
    "Check dates and public access with the organizer. Match the calendar before suggesting an event.",
  ],
  [
    "Sports",
    /\b(coach|bulldogs|grizzlies|athletics|football|basketball|soccer|playoffs?|baseball|stadium|hockey)\b/i,
    "Check the official team release and schedule.",
  ],
  [
    "Community",
    /\b(viral|creator|local artist|neighbou?rhood|volunteers?|donat\w*|gift|rescues?|record.breaking|fundrais\w*|celebrat\w*|award\w*|milestone)\b/i,
    "Trace the original local source, confirm context and obtain consent before any media reuse.",
  ],
];

function classify({ title, hint = "", manual }, age) {
  const preview = hint.slice(0, 240);
  const text = title + " " + preview;
  if (!local.test(text)) return { skip: "outside or unclear location" };
  if (sensitive.test(text)) return { skip: "sensitive — editor only" };
  if (
    /\b(sponsored|partner stories|public notices|opinion:|press release:|best of central valley business)\b/i.test(
      title,
    )
  )
    return { skip: "promotional or opinion" };
  const change =
    closing.test(title) ||
    opening.test(title) ||
    (topics.slice(0, 2).some(([, re]) => re.test(text)) &&
      opening.test(preview.slice(0, 110)));
  let topic =
    topics.find(([, re]) => re.test(title)) ??
    topics.find(([, re]) => re.test(preview));
  if (change && topics[0][1].test(text)) topic = topics[0];
  if (
    !topic &&
    change &&
    /\b(shop|restaurant|business|location|doors|venue|boutique|brewpub|plaza)\b/i.test(
      text,
    )
  )
    topic = topics[0];
  if ((manual && !topic) || (!change && people.test(title)))
    topic = topics.at(-1);
  if (
    closing.test(title) &&
    (!topic || topic === topics[0] || topic === topics[1])
  )
    topic = [
      "Closures",
      closing,
      "Verify the last public day, which branches are affected and whether the closure is temporary.",
    ];
  if (!topic) return { skip: "no local angle detected" };
  const [beat, , check] = topic;
  const priority =
    (age > 6 ? -3 : 0) +
    (change ? 5 : 0) +
    (/\b(approved|funding|delays|secures|awarded|grants?|plans to|signs|hires|wins|announces?|named|expected to become)\b/i.test(
      title,
    )
      ? 2
      : 0) +
    (beat === "Community" && people.test(title) ? 3 : 0) +
    (["Openings", "Food", "Closures"].includes(beat) ? 3 : 0) +
    (local.test(title) ? 2 : 0) +
    (age <= 2 ? 3 : age <= 6 ? 2 : 0);
  return {
    beat,
    priority,
    check,
    change,
    tentative: !!manual || uncertain.test(text),
  };
}

// Group likely coverage for reading only. Count links, never confirmations.
const ignore = new Set(
  "the and for from that with city fresno clovis county valley central california new will may council here this into have could how where north south after more first opens opening coming location local next".split(
    " ",
  ),
);
function terms(title) {
  return new Set(
    title
      .toLowerCase()
      .replace(/[’']s\b/g, "")
      .replace(/(\d+)m(?:illion)?\b/g, "$1 million")
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3 && !ignore.has(w)),
  );
}
export function related(a, b) {
  const left = terms(a),
    right = terms(b);
  const overlap = [...left].filter((t) => right.has(t));
  return (
    a === b ||
    (overlap.length >= 3 &&
      overlap.length >= Math.min(left.size, right.size) * 0.45 &&
      overlap.some((t) => t.length >= 5))
  );
}

export async function discover(
  read,
  {
    now = new Date(),
    sources = feeds,
    tips = [],
    previous = [],
    priorHealth = [],
  } = {},
) {
  const today = pacificDay(now);
  const age = (day) => (Date.parse(today) - Date.parse(day)) / 86400000;
  const results = await Promise.all(
    sources.map(async (feed) => {
      try {
        const rows = parse(feed, await read(feed.url), now);
        return { feed, rows };
      } catch (err) {
        return { feed, rows: [], error: err.message };
      }
    }),
  );
  if (!Array.isArray(tips)) throw Error("Expected a JSON array of public tips");
  if (tips.length)
    results.push({
      feed: { name: "Manual tips" },
      rows: tips.map((t) => {
        if (
          !t ||
          typeof t.title !== "string" ||
          !clean(t.title) ||
          typeof t.day !== "string" ||
          typeof t.url !== "string" ||
          !canonical(t.url) ||
          !validDay(t.day) ||
          t.day > today
        )
          throw Error(
            "Each tip needs a title, public HTTPS URL and non-future YYYY-MM-DD day",
          );
        return {
          title: clean(t.title),
          day: t.day,
          url: canonical(t.url),
          manual: true,
        };
      }),
    });
  const health = [],
    articles = new Map(),
    skipped = {},
    otherLocal = [];
  for (const { feed, rows, error } of results) {
    const external = rows.filter((r) => r.external).length;
    const valid = rows.filter(
      (r) => r.url && r.title && validDay(r.day) && r.day <= today,
    );
    const recent = valid.filter((r) => age(r.day) < 14);
    // A small rolling feed can lose a whole interval while still returning HTTP 200.
    const last = priorHealth.find((h) => h.url === feed.url);
    const sample = feed.url
      ? valid.map((r) =>
          createHash("sha256").update(r.url).digest("hex").slice(0, 16),
        )
      : [];
    const gap = Boolean(
      sample.length &&
      last?.sample?.length &&
      !sample.some((id) => last.sample.includes(id)),
    );
    const status = error
      ? "unavailable"
      : !valid.length
        ? "empty or changed"
        : !recent.length
          ? "stale"
          : rows.length !== valid.length + external
            ? "partial"
            : gap
              ? "no overlap — check archive"
              : "ok";
    health.push({
      ...feed,
      status,
      error,
      gap,
      sample: sample.length ? sample : last?.sample,
      read: rows.length,
      external,
      invalid: rows.length - valid.length - external,
      recent: recent.length,
      newest: valid
        .map((r) => r.day)
        .sort()
        .at(-1),
    });
    for (const row of recent) {
      if (articles.has(row.url)) continue;
      articles.set(row.url, { ...row, source: feed.name });
    }
  }
  const known = new Map(
    previous.filter((x) => age(x.day) < 14).map((x) => [x.url, x]),
  );
  const groups = [];
  for (const row of articles.values()) {
    const { hint, ...item } = row;
    const signal = classify(row, age(row.day));
    if (signal.skip) {
      if (signal.skip === "no local angle detected") otherLocal.push(item);
      skipped[signal.skip] = (skipped[signal.skip] ?? 0) + 1;
      continue;
    }
    const old = known.get(item.url);
    const state = !old
      ? "new"
      : old.title !== item.title || old.day !== item.day
        ? "changed"
        : "seen";
    const link = { ...item, state };
    known.set(item.url, { title: item.title, url: item.url, day: item.day });
    const same = groups.find((g) => related(g.links[0].title, item.title));
    if (same) {
      same.links.push(link);
      same.tentative ||= signal.tentative;
      same.priority = Math.max(same.priority, signal.priority);
      same.change ||= signal.change;
    } else groups.push({ ...signal, links: [link] });
  }
  const leads = groups
    .map((g) => {
      const fresh = g.links.some((l) => l.state !== "seen");
      const followUp =
        g.links.some((l) => l.state !== "new") ||
        (fresh &&
          previous.some(
            (old) => age(old.day) < 14 && related(old.title, g.links[0].title),
          ));
      g.links.sort(
        (a, b) =>
          Number(a.state === "seen") - Number(b.state === "seen") ||
          b.day.localeCompare(a.day),
      );
      return {
        ...g,
        state: !fresh ? "seen" : followUp ? "recheck" : "new",
        latest: g.links
          .map((l) => l.day)
          .sort()
          .at(-1),
      };
    })
    .sort(
      (a, b) => b.priority - a.priority || b.latest.localeCompare(a.latest),
    );
  // Preserve the two strongest pitches, then favor variety and never fill with weak leads.
  const fresh = leads.filter((g) => g.state !== "seen" && g.priority >= 5);
  const beats = new Set();
  const picks = [];
  for (const lead of fresh)
    if ((picks.length < 2 || !beats.has(lead.beat)) && picks.length < 5) {
      beats.add(lead.beat);
      picks.push(lead);
    }
  for (const lead of fresh)
    if (
      picks.length < 5 &&
      !picks.includes(lead) &&
      picks.filter((p) => p.beat === lead.beat).length < 2
    )
      picks.push(lead);
  picks.sort(
    (a, b) => b.priority - a.priority || b.latest.localeCompare(a.latest),
  );
  return {
    checked: now.toISOString(),
    today,
    health,
    skipped,
    otherLocal,
    unique: articles.size,
    history: [...known.values()],
    leads,
    picks: picks.map((p) => leads.indexOf(p)),
  };
}
