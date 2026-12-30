import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { discover, related } from "./story-discovery.mjs";
import { brief, run } from "./discover-stories.mjs";

const now = new Date("2026-12-27T04:00:00Z");
const source = { name: "Example", url: "https://local.test/feed/" };
const cards = {
  name: "Roundup",
  url: "https://daily.test/news",
  format: "cards",
};
function item(
  title,
  slug = "story",
  description = "",
  date = now.toUTCString(),
) {
  return (
    "<item><title>" +
    title +
    "</title><link><![CDATA[https://local.test/" +
    slug +
    "]]></link><pubDate><![CDATA[" +
    date +
    "]]></pubDate><description><![CDATA[<p>" +
    description +
    "</p>]]></description></item>"
  );
}
const rss = (...items) =>
  "<rss><channel>" + items.join("") + "</channel></rss>";
const scan = (body, opts = {}) =>
  discover(() => body, { now, sources: [source], ...opts });

test("section and daily coverage surface one tentative local lead without storing copy", async () => {
  const business = rss(
    item(
      "Fresno council cleared way for Trader Joe&#8217;s on Herndon",
      "retail?utm_source=test#main",
      "Another grocery store under discussion. Unpublished detail.",
      "Mon, 21 Dec 2026 18:00:00 GMT",
    ),
  );
  const article =
    '<a href="/news/2026-12-22/retail"><span class="gv-story__title"><span aria-hidden="true">X</span>Fresno council cleared a grocery store site at Herndon where Trader Joe’s may land</span><span class="gv-story__dek">A proposal.</span></a>';
  const data = await discover(
    (url) => (url === cards.url ? article : business),
    { now, sources: [source, cards] },
  );
  assert.equal(data.today, "2026-12-26");
  assert.deepEqual(data.picks, [0]);
  const [lead] = data.leads;
  assert.equal(lead.beat, "Openings");
  assert.ok(lead.tentative);
  assert.equal(lead.links.length, 2);
  assert.equal(lead.links[1].url, "https://local.test/retail");
  assert.equal(lead.links[0].url, "https://daily.test/news/2026-12-22/retail");
  assert.ok(!JSON.stringify(data).includes("Unpublished detail"));
  assert.ok(!brief({ ...data, manual: [] }).includes("X Fresno"));
});
test("nonlocal, sensitive and ambiguous headlines cannot crowd out a new shop", async () => {
  const data = await scan(
    rss(
      item("A supermarket opens in Denver", "a"),
      item("Clovis coffee shop shooting", "b"),
      item("Fresno trustee opens up in interview", "c"),
      item("New shop opens in Fresno", "d"),
      item("Clovis shop closing for repairs", "e"),
    ),
  );
  assert.deepEqual(data.leads.map((x) => x.beat).sort(), [
    "Closures",
    "Openings",
  ]);
  assert.equal(data.picks.length, 2);
  assert.equal(
    Object.values(data.skipped).reduce((a, b) => a + b),
    3,
  );
});
test("Pacific date boundaries, malformed entries and duplicates", async () => {
  const title = "A Fresno bakery opens";
  const data = await scan(
    rss(
      item(title, "x"),
      item(title, "x?utm_source=ad"),
      item(title, "a", "", "2026-12-13T07:59:59Z"),
      item(title, "b", "", "2026-12-13T08:00:00Z"),
      item(title, "c", "", "2026-12-27T04:00:01Z"),
      item(title, "d", "", "bad"),
      item(title, "e").replace("https://local.test/e", "javascript:bad"),
      item(title, "f").replace("local.test", "other.test"),
    ),
  );
  assert.equal(data.unique, 2);
  assert.equal(data.health[0].external, 1);
  assert.equal(data.health[0].invalid, 3);
  assert.equal(data.health[0].status, "partial");
  assert.equal(data.leads[0].links.length, 2);
});
test("outages, stale feeds and HTML challenge pages are visible and isolated", async () => {
  const sources = ["ok", "offline", "stale", "empty"].map((name) => ({
    name,
    url: "https://local.test/" + name,
  }));
  const data = await discover(
    (url) => {
      if (url.endsWith("offline")) throw Error("HTTP 503");
      if (url.endsWith("stale"))
        return rss(item("Clovis restaurant opens", "old", "", "2025-01-01"));
      if (url.endsWith("empty")) return "<html>please log in</html>";
      return rss(item("Clovis restaurant opens"));
    },
    { now, sources },
  );
  assert.deepEqual(
    data.health.map((h) => h.status),
    ["ok", "unavailable", "stale", "empty or changed"],
  );
  assert.equal(data.picks.length, 1);
});
test("unchanged topics stay off the shortlist but revisions and fresh coverage return", async () => {
  const headline = "Fresno awards funding to Central Avenue library renovation";
  const first = await scan(rss(item(headline)));
  const previous = first.history;
  const again = await scan(rss(item(headline)), { previous });
  assert.equal(again.leads[0].state, "seen");
  assert.equal(again.picks.length, 0);
  const update = await scan(rss(item(headline + " this week")), { previous });
  assert.equal(update.leads[0].state, "recheck");
  assert.equal(update.leads[0].links[0].state, "changed");
  const follow = await scan(
    rss(
      item(
        "Central Avenue library renovation funding approved in Fresno",
        "next",
      ),
    ),
    { previous },
  );
  assert.equal(follow.leads[0].state, "recheck");
  assert.ok(
    !related("Fresno shop opens on Palm", "Fresno shop opens on Herndon"),
  );
});
test("manual tips are unverified and never fetched", async () => {
  const tip = {
    day: "2026-12-25",
    title: "Fresno artist goes viral",
    url: "https://social.test/post",
  };
  const data = await discover(() => assert.fail(), {
    sources: [],
    now,
    tips: [tip],
  });
  assert.equal(data.leads[0].tentative, true);
  assert.equal(data.leads[0].links[0].manual, true);
  for (const invalid of [
    { url: "file:///x" },
    { day: "2026-02-30" },
    { day: "2026-12-27" },
    { title: " " },
  ])
    await assert.rejects(
      scan("", { tips: [{ ...tip, ...invalid }] }),
      /Each tip/,
    );
});
test("standalone report and manual run share history, rotate sources and never overwrite", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "wuf-stories-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const read = (url) =>
    url === "https://gvwire.com/category/business/feed/"
      ? rss(
          item("New grocery store opens in Clovis").replace(
            "local.test",
            "gvwire.com",
          ),
        )
      : "";
  const first = await run({ dir, now, read, stamp: "20261227T040000Z" });
  const next = await run({ dir, now: new Date(+now + 1000), read });
  assert.equal(first.data.picks.length, 1);
  assert.equal(next.data.picks.length, 0);
  assert.equal(first.data.manual.length, 10);
  assert.notEqual(first.data.manual.at(-1).name, next.data.manual.at(-1).name);
  assert.match(readFileSync(first.path + ".txt", "utf8"), /New grocery/);
  assert.equal(statSync(first.path + ".json").mode & 0o077, 0);
  await assert.rejects(
    run({ dir, now, read, stamp: "20261227T040000Z" }),
    /EEXIST/,
  );
});

test("a rolling feed that changes completely flags a coverage gap even after an outage", async () => {
  const first = await scan(rss(item("Clovis shop opens", "one")));
  const failed = await scan("unavailable", { priorHealth: first.health });
  const next = await scan(rss(item("New Fresno park opens", "two")), {
    priorHealth: failed.health,
  });
  assert.ok(next.health[0].gap);
  assert.match(next.health[0].status, /archive/);
  const overlap = await scan(
    rss(item("Fresno show", "three"), item("New Fresno park opens", "two")),
    { priorHealth: next.health },
  );
  assert.equal(overlap.health[0].gap, false);
});
test("cap the shortlist, preserve the most urgent stories and keep other local links for review", async () => {
  const data = await scan(
    rss(
      ...[
        "Fresno shop opens",
        "Clovis store launches",
        "New mall opens in Fresno",
        "Clovis chef arrives",
        "Fresno volunteer award",
        "Fresno concert",
        "Clovis coach",
        "Streetlights in Fresno",
      ].map((title, i) => item(title, "post-" + i)),
    ),
  );
  assert.equal(data.picks.length, 5);
  assert.equal(
    data.picks.filter((i) => data.leads[i].beat === "Openings").length,
    2,
  );
  assert.equal(data.otherLocal.length, 1);
});

test("two differently worded headlines about a closing are one lead", async () => {
  const data = await scan(
    rss(
      item("Davis Bicycles in Clovis closing after 71 years", "a"),
      item("Davis Bicycles in Clovis to close after more than 70 years", "b"),
    ),
  );
  assert.equal(data.leads.length, 1);
  assert.equal(data.leads[0].beat, "Closures");
  assert.equal(data.leads[0].links.length, 2);
});
