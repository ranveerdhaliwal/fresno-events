import fs from 'node:fs';
import ts from '/home/ranveer/app/fresno-events/node_modules/typescript/lib/typescript.js';
const root = '/home/ranveer/app/fresno-events';
const out = new URL('.', import.meta.url).pathname;
const runtime = out + 'fair-repair-runtime/';
fs.mkdirSync(runtime, { recursive: true });
for (const name of ['occurrence-url-link', 'linked-priority', 'occurrence-relink']) {
  let source = fs.readFileSync(`${root}/workers/ingest/src/candidates/${name}.utils.ts`, 'utf8');
  source = source.replaceAll('"@fresno-events/shared"', JSON.stringify(`file://${root}/packages/shared/dist/index.js`))
    .replaceAll('"@/candidates/occurrence-url-link.utils"', '"./occurrence-url-link.mjs"')
    .replaceAll('"@/candidates/linked-priority.utils"', '"./linked-priority.mjs"');
  fs.writeFileSync(runtime + name + '.mjs', ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
  }).outputText);
}
const { computeRelinkPatches } = await import('./fair-repair-runtime/occurrence-relink.mjs');
const decisions = JSON.parse(fs.readFileSync(out + 'authorized-decisions.json'));
const collapsed = JSON.parse(fs.readFileSync(out + 'fair-collapsed-performances.json'));
const targetIds = new Set([...decisions.groups.review_fair_batch, ...collapsed.map(r => r.id)]);
const rows = JSON.parse(fs.readFileSync(out + 'repair-plan-event_candidates.json'));
const events = JSON.parse(fs.readFileSync(out + 'repair-plan-events.json'));
const api = JSON.parse(fs.readFileSync(out + 'source-checks/fair-repair-api.json'));
const stages = new Map();
for (const day of api.d.Days) {
  const [month, date, year] = day.DateString.split('/');
  for (const slot of day.Times ?? []) for (const item of slot.Items ?? []) {
    stages.set(`venue:big-fresno-fair:${item.EventID}:${year}-${month}-${date}`, item.Locations?.[0]?.Name?.trim());
  }
}
const result = await computeRelinkPatches(rows, events, { crossSourceDedupe: true });
const byId = new Map(rows.map(r => [r.id, r]));
const plan = result.patches.filter(p => targetIds.has(p.id)).map(p => {
  const row = byId.get(p.id);
  if (row.source !== 'scrape:www.fresnofair.com') throw new Error('Non-Fair target');
  const normalized_event = { ...row.normalized_event };
  const stage = stages.get(row.source_event_id);
  if (stage && !normalized_event.descriptionText?.startsWith('Location at the Fair:')) {
    normalized_event.descriptionText = `Location at the Fair: ${stage}.${normalized_event.descriptionText ? `\n\n${normalized_event.descriptionText}` : ''}`;
  }
  if (normalized_event.venueLat === 0 && normalized_event.venueLng === 0) {
    delete normalized_event.venueLat;
    delete normalized_event.venueLng;
  }
  // Do not turn repaired holds into approvals merely because another row is published.
  if (p.status === 'approved' && row.status !== 'approved') p.status = p.matched_event_id ? 'needs_changes' : 'pending_review';
  return { ...p, normalized_event, before: { status: row.status, occurrence_id: row.occurrence_id,
    canonical_candidate_id: row.canonical_candidate_id, matched_event_id: row.matched_event_id } };
});
if (plan.length !== 374) throw new Error(`Unexpected Fair target count ${plan.length}`);
const groups = new Map();
for (const p of plan) {
  const starts = groups.get(p.occurrence_id) ?? new Set();
  starts.add(Date.parse(p.normalized_event.startTs));
  groups.set(p.occurrence_id, starts);
}
if ([...groups.values()].some(starts => starts.size > 1)) throw new Error('Different Fair times still share an occurrence');
fs.writeFileSync(out + 'fair-repair-plan.json', JSON.stringify({ parent: 'series:bigfresnofair:2026',
  targets: plan.length, uniqueOccurrences: groups.size, fullPlanSummary: result.summary, patches: plan }, null, 2));
console.log(JSON.stringify({ targets: plan.length, uniqueOccurrences: groups.size,
  statusCounts: Object.fromEntries([...new Set(plan.map(p => p.status))].map(s => [s, plan.filter(p => p.status === s).length])),
  restoredCollapsed: plan.filter(p => p.before.status === 'duplicate' && !p.canonical_candidate_id).length }));
