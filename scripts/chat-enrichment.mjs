// Cloud-dev candidate enrichment for interactive promotion runs.
// Export once, review source fields, then pass explicit ID/version decisions to apply.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { eventCategories, sanitizeEventTags, suggestEventPriority } from '../packages/shared/dist/index.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const [command, file] = process.argv.slice(2);
if (!['export', 'check', 'apply'].includes(command) || !file) {
  throw Error('Usage: node scripts/chat-enrichment.mjs export queue.json | check decisions.json | apply decisions.json');
}
const env = Object.fromEntries(fs.readFileSync(root + 'apps/api/.dev.vars', 'utf8')
  .split(/\r?\n/).filter(line => /^[A-Z_]+=/.test(line)).map(line => {
    const at = line.indexOf('=');
    return [line.slice(0, at), line.slice(at + 1).replace(/^"|"$/g, '')];
  }));
if (!/^DEV_TARGET=cloud-dev\s*$/m.test(fs.readFileSync(root + 'dev-target.env', 'utf8')) ||
    env.SUPABASE_URL !== 'https://mrfkpvbvgzbtcutulfnc.supabase.co' || !env.SUPABASE_SERVICE_ROLE_KEY) {
  throw Error('Expected the cloud-dev profile and database');
}
const active = 'in.(pending_review,needs_changes,awaiting_enrichment)';
const columns = 'id,status,source,title,source_event_id,updated_at,created_at,detail_status,normalized_event,matched_event_id,canonical_candidate_id,occurrence_id,suggested_priority,confidence_score,review_notes';
async function request(query, patch) {
  const headers = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY };
  if (patch) Object.assign(headers, { 'Content-Type': 'application/json', Prefer: 'return=representation' });
  const response = await fetch(env.SUPABASE_URL + '/rest/v1/event_candidates?' + new URLSearchParams(query), {
    headers, method: patch ? 'PATCH' : 'GET', body: patch && JSON.stringify(patch), signal: AbortSignal.timeout(45000)
  });
  if (!response.ok) throw Error('Candidate request returned HTTP ' + response.status);
  return response.json();
}
async function queue() {
  const rows = [];
  while (true) {
    const page = await request({ select: columns, status: active, order: 'id', offset: rows.length, limit: 500 });
    rows.push(...page);
    if (page.length < 500) return rows;
  }
}
const rows = await queue();
if (command === 'export') {
  fs.writeFileSync(file, JSON.stringify(rows), { mode: 0o600, flag: 'wx' });
  console.log('Exported', rows.length, 'active candidates.');
} else {
  const plans = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(plans)) throw Error('Expected an array of decisions');
  const current = new Map(rows.map(row => [row.id, row]));
  const seen = new Set();
  const work = [];
  const stale = [];
  for (const p of plans) {
    if (seen.has(p.id) || !p.id || !p.updated_at || !eventCategories.includes(p.category) ||
        !Number.isInteger(p.priority) || p.priority < 0 || p.priority > 5 ||
        !Number.isFinite(p.confidence) || p.confidence < 0 || p.confidence > 1 ||
        !Array.isArray(p.tags) || !p.tags.every(t => typeof t === 'string') ||
        (p.cleaned_title != null && (typeof p.cleaned_title !== 'string' || !p.cleaned_title.trim())) ||
        typeof p.reason !== 'string' || !p.reason.trim() || typeof p.ready !== 'boolean') {
      throw Error('Invalid or repeated candidate decision ' + p.id);
    }
    seen.add(p.id);
    const row = current.get(p.id);
    if (!row || row.updated_at !== p.updated_at || row.detail_status === 'pending' || row.review_notes?.trimStart().startsWith('[ai]')) {
      stale.push(p.id);
      continue;
    }
    const event = row.normalized_event;
    const priority = suggestEventPriority(event)?.priority ?? p.priority;
    const notes = '[ai] Codex chat: ' + p.reason.trim() + (row.review_notes ? '\n' + row.review_notes : '');
    const patch = { review_notes: notes, suggested_priority: priority, confidence_score: p.confidence };
    const tags = sanitizeEventTags([...(event.tags ?? []), ...p.tags]);
    const title = p.cleaned_title?.trim() || event.title;
    if (title !== event.title) patch.title = title;
    if (title !== event.title || p.category !== event.category || JSON.stringify(tags) !== JSON.stringify(event.tags ?? [])) {
      patch.normalized_event = { ...event, title, category: p.category, tags };
    }
    if (row.status === 'awaiting_enrichment' && p.ready) patch.status = 'pending_review';
    work.push({ row, patch });
  }
  console.log(JSON.stringify({ eligible: work.length, skipped: stale }));
  if (command === 'apply') {
    let next = 0;
    const conflicts = [], errors = [];
    async function consume() {
      while (next < work.length) {
        const { row, patch } = work[next++];
        try {
          const result = await request({ id: 'eq.' + row.id, updated_at: 'eq.' + row.updated_at, status: 'eq.' + row.status, select: 'id' },
            { ...patch, updated_at: new Date().toISOString() });
          if (result.length !== 1) conflicts.push(row.id);
        } catch (error) { errors.push({ id: row.id, error: error.message }); }
      }
    }
    await Promise.all(Array.from({ length: Math.min(6, work.length) }, consume));
    console.log(JSON.stringify({ applied: work.length - conflicts.length - errors.length, conflicts, errors }));
    if (conflicts.length || errors.length || stale.length) process.exitCode = 1;
  }
}
