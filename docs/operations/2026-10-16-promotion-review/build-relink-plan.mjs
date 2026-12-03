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
const label = process.argv[2] ?? 'pre-maintenance';
const rows = JSON.parse(fs.readFileSync(out + label + '-event_candidates.json'));
const events = JSON.parse(fs.readFileSync(out + label + '-events.json'));
const result = await computeRelinkPatches(rows, events, { crossSourceDedupe: true });
const byId = new Map(rows.map(r => [r.id, r]));
const groups = new Map();
for (const patch of result.patches) {
  const row = byId.get(patch.id);
  if (!row.source_event_id.startsWith('venue:big-fresno-fair:')) continue;
  const ids = groups.get(patch.occurrence_id) ?? new Set();
  ids.add(row.source_event_id); groups.set(patch.occurrence_id, ids);
  if (['pending_review', 'needs_changes', 'awaiting_enrichment'].includes(row.status) && patch.status === 'approved') throw Error('Relink would approve a Fair hold');
}
if ([...groups.values()].some(ids => ids.size > 1)) throw Error('Relink would collapse separate Fair CMS performances');
fs.writeFileSync(out + 'relink-plan-full.json', JSON.stringify(result, null, 2));
console.log(JSON.stringify({ summary: result.summary, fairSeparateGroups: groups.size, fairGuard: 'passed' }));
