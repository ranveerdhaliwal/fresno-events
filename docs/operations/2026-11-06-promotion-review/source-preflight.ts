import { writeFileSync } from "node:fs";
import { scrape as library } from "../../../workers/ingest/src/venues/fresno-library/run";
import { scrape as arts } from "../../../workers/ingest/src/venues/fresno-state-arts/run";
import { scrape as philharmonic } from "../../../workers/ingest/src/venues/fresno-philharmonic/run";

const ctx = {
  runId: "november6-read-only-preflight",
  now: new Date(),
  userAgent: "WhatUpFresnoBot/0.1",
  dryRun: true,
  config: {},
  secrets: {}
} as Parameters<typeof library>[0];

for (const [name, scrape] of [["library", library], ["arts", arts], ["philharmonic", philharmonic]] as const) {
  const result = await scrape(ctx);
  writeFileSync(new URL(`./preflight-${name}.json`, import.meta.url), JSON.stringify(result, null, 2) + "\n");
  console.log(name, "events", result.events.length, "errors", result.errors.length, "requests", result.metrics.pagesVisited);
  for (const error of result.errors) console.log(error.message);
}
