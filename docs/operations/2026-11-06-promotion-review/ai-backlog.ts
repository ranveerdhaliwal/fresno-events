// Read-only audit using the same eligibility predicate as the live pipeline.
import { readFileSync, writeFileSync } from "node:fs";
import { candidateNeedsEnrichment } from "../../../workers/ingest/src/candidates/enrichment-candidate.utils";

const rows = JSON.parse(readFileSync(new URL("./final-event_candidates.json", import.meta.url), "utf8"));
const active = new Set(["awaiting_enrichment", "pending_review", "needs_changes"]);
const backlog = rows.filter((row: any) => active.has(row.status) && candidateNeedsEnrichment(row));
const counts = (key: string) => backlog.reduce((result: Record<string, number>, row: any) => {
  result[row[key]] = (result[row[key]] ?? 0) + 1;
  return result;
}, {});
const result = {
  count: backlog.length,
  by_status: counts("status"),
  by_source: counts("source"),
  candidates: backlog.map((row: any) => ({ id: row.id, source: row.source, status: row.status, title: row.title }))
};
writeFileSync(new URL("./ai-backlog.json", import.meta.url), JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify({ ...result, candidates: undefined }, null, 2));
