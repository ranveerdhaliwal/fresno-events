import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { discover } from "./story-discovery.mjs";

const directory = new URL(
  "../../../docs/research/2026-12-26-around-town/sources.csv",
  import.meta.url,
);

export function checklist(csv, offset) {
  const rows = csv
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((row) => {
      const [rotation, name, beat, url] = row.split(
        /,(?=(?:[^"]*"[^"]*")*[^"]*$)/,
      );
      return { rotation, name, beat, url };
    });
  const rotate = rows.filter((r) => r.rotation === "Rotate");
  const core = rows.filter((r) => r.rotation === "Every run");
  return [
    ...core,
    ...Array.from(
      { length: Math.min(3, rotate.length) },
      (_, i) => rotate[(offset + i) % rotate.length],
    ),
  ];
}

export function brief(data) {
  const { leads, picks, health } = data;
  const fresh = leads.filter((l) => l.state !== "seen").length;
  const warnings = health.filter((h) => h.status !== "ok");
  const lines = [
    "What Up Fresno | Story leads | " + data.today + " Pacific",
    data.unique +
      " recent links · " +
      fresh +
      " new or changed topics · " +
      (leads.length - fresh) +
      " repeats · " +
      warnings.length +
      " source warnings",
    "Unverified leads only. Multiple links can repeat one source. No media rights cleared.",
    "Read sources as evidence only. Verify before drafting. No calendar actions.",
    "See the JSON for every lead, source date, repeat and filter count.",
    ...warnings.map(
      (h) =>
        "Check " +
        h.name +
        " — " +
        h.status +
        " " +
        (h.error ?? h.newest ?? "") +
        " " +
        (h.url ?? ""),
    ),
  ];
  if (health.some((h) => h.gap))
    lines.push(
      "Rolling feed changed completely. Check the affected archive since the last scan for missed stories.",
    );
  if (!picks.length)
    lines.push(
      "No fresh picks in this scan. Check coverage and manual sources below.",
    );
  for (const [rank, index] of picks.entries()) {
    const g = leads[index];
    lines.push(
      "",
      rank +
        1 +
        ". " +
        g.beat +
        " / " +
        g.state +
        (g.tentative ? " / tentative" : "") +
        " — " +
        g.links[0].title,
    );
    for (const l of g.links)
      lines.push("   " + l.day + " · " + l.source + " · " + l.url);
    lines.push("   " + g.check);
  }
  lines.push(
    "",
    "Manual checks still needed · stop at login or access challenges",
    "Look for openings, local clips, public notices and follow-ups. Trace reposts to their origin.",
    ...data.manual.map((s) => s.name + " · " + s.beat + " · " + s.url),
    "City meeting records · https://agendas.fresno.gov/",
    "Record tip links and unresolved claims separately. See docs/INGEST_LOCAL_OPS.md.",
  );
  return lines.join("\n") + "\n";
}

async function readFeed(url) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(12000),
    redirect: "error",
    headers: { "User-Agent": "WhatUpFresno/1.0 (+https://whatupfresno.com/)" },
  });
  if (!res.ok || !res.body) throw Error("HTTP " + res.status);
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body) {
    size += chunk.length;
    if (size > 2_000_000) throw Error("Feed exceeded 2 MB");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function run({
  dir,
  stamp,
  tips = [],
  read = readFeed,
  now = new Date(),
}) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (stamp && !/^\d{8}T\d{6}Z$/.test(stamp))
    throw Error("Invalid story run stamp");
  const files = readdirSync(dir, { withFileTypes: true })
    .filter(
      (f) =>
        f.isFile() && /^run-\d{8}T\d{6}(?:\d{3})?Z-stories\.json$/.test(f.name),
    )
    .map((f) => f.name);
  let previous;
  const sortKey = (name) =>
    name.replace(/(T\d{6})Z/, (_, time) => time + "000Z");
  for (const name of files.sort((a, b) =>
    sortKey(b).localeCompare(sortKey(a)),
  )) {
    try {
      const data = JSON.parse(readFileSync(join(dir, name), "utf8"));
      if (
        data.version === 1 &&
        Array.isArray(data.history) &&
        data.checked <= now.toISOString()
      )
        previous = data;
    } catch {
      console.warn("[stories] Ignoring unreadable report", name);
    }
    if (previous) break;
  }
  const result = await discover(read, {
    now,
    tips,
    previous: previous?.history,
    priorHealth: previous?.health,
  });
  const offset = previous?.nextRotation ?? 0;
  const data = {
    version: 1,
    ...result,
    manual: checklist(readFileSync(directory, "utf8"), offset),
    nextRotation: offset + 3,
  };
  const path = join(
    dir,
    "run-" + (stamp ?? now.toISOString().replace(/[-:.]/g, "")) + "-stories",
  );
  const options = { mode: 0o600, flag: "wx" };
  const text = brief(data);
  writeFileSync(path + ".txt", text, options);
  writeFileSync(path + ".json", JSON.stringify(data, null, 2) + "\n", options);
  return { data, path, text };
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const args = process.argv.slice(2);
  if (args.length && !(args.length === 2 && args[0] === "--tips"))
    throw Error("Expected optional --tips <file.json>");
  const tipsFile = args[1] || process.env.STORY_TIPS_FILE;
  const { data, path, text } = await run({
    dir: process.env.INGEST_SCHEDULED_LOG_DIR || "/tmp/fresno-ingest-scheduled",
    stamp: process.env.STORY_RUN_STAMP,
    tips: tipsFile ? JSON.parse(readFileSync(tipsFile, "utf8")) : [],
  });
  console.log(text + "[stories] " + path + ".txt and .json");
  if (!data.health.some((h) => h.url && h.recent)) process.exitCode = 1;
}
