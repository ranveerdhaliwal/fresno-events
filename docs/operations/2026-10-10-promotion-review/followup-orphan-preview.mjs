import fs from 'node:fs';
import {planPublishedOrphanDeletions} from '../../../packages/shared/dist/index.js';
const p=new URL('.',import.meta.url).pathname;
const rows=JSON.parse(fs.readFileSync(p+'followup-final-event_candidates.json'));
const events=JSON.parse(fs.readFileSync(p+'followup-final-events.json'));
const votes=new Map();for(const r of rows)if(r.canonical_candidate_id&&r.matched_event_id)votes.set(r.matched_event_id,(votes.get(r.matched_event_id)??0)+1);
const plan=planPublishedOrphanDeletions(events.filter(e=>e.status==='scheduled').map(e=>({id:e.id,slug:e.slug,title:e.title,startTs:e.start_ts,venueName:e.venues?.name??e.venues?.[0]?.name??'',source:e.source,sourceEventId:e.source_event_id,occurrenceId:e.occurrence_id})),votes);
fs.writeFileSync(p+'followup-orphan-preview.json',JSON.stringify({scheduled:events.filter(e=>e.status==='scheduled').length,wouldDelete:plan.length,deletions:plan,applied:false},null,2));console.log('Orphan preview',plan.length,'deletions; none applied');
