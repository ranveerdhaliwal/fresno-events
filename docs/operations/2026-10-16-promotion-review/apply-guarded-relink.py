"""Apply repository-computed occurrence maintenance, preserving explicit prior holds.
Only occurrence/canonical/status/priority metadata is written, never event content.
"""
from pathlib import Path
from datetime import datetime,timezone
from concurrent.futures import ThreadPoolExecutor
from threading import Lock
import json,urllib.request,urllib.parse,collections
p=Path(__file__).parent;root=p.parents[2];rows={r['id']:r for r in json.load(open(p/'pre-maintenance-final-event_candidates.json'))};baseline={r['id']:r for r in json.load(open(p/'before-event_candidates.json'))};published={r['id'] for r in json.load(open(p/'pre-maintenance-final-events.json'))};result=json.load(open(p/'relink-plan-full.json'));prior=json.load(open(p.parent/'2026-10-10-promotion-review/authorized-decisions.json'));held=set(prior['groups']['hold']);allowed={'occurrence_id','occurrence_key','url_key','canonical_candidate_id','matched_event_id','status','suggested_priority'};patches=[];preserved=[]
for raw in result['patches']:
 r=rows[raw['id']];patch={k:v for k,v in raw.items() if k!='id'};assert set(patch)<=allowed
 if r['source_event_id'].startswith('venue:big-fresno-fair:') and r['status'] in ['pending_review','needs_changes','awaiting_enrichment']:assert patch['status']!='approved','Do not approve Fair holds'
 if raw['id'] in held and baseline[raw['id']]['status'] in ['pending_review','needs_changes'] and patch['status']=='approved':
  patch['status']='needs_changes' if patch['matched_event_id'] else 'pending_review';preserved.append(raw['id'])
 if patch['status']=='approved' and r['status']!='approved':assert patch['matched_event_id'] in published,'Only existing published-occurrence markers may be restored'
 if any(r.get(k)!=v for k,v in patch.items()):patches.append({'id':r['id'],'before':{k:r.get(k) for k in patch},'guard_updated_at':r['updated_at'],'patch':patch})
assert len(patches)<=600,'Unexpectedly large maintenance delta; review again'
(p/'guarded-relink-plan.json').write_text(json.dumps({'patches':patches,'preserved_original_hold_ids':preserved,'published_event_writes':0},indent=2)+'\n')
env={}
for line in (root/'workers/ingest/.dev.vars').read_text().splitlines():
 if '=' in line and not line.startswith('#'):
  k,v=line.split('=',1);env[k]=v.strip().strip('"')
assert env['SUPABASE_URL']=='https://mrfkpvbvgzbtcutulfnc.supabase.co'
h={'apikey':env['SUPABASE_SERVICE_ROLE_KEY'],'Authorization':'Bearer '+env['SUPABASE_SERVICE_ROLE_KEY'],'Content-Type':'application/json','Prefer':'return=representation'};lock=Lock()
def apply(r):
 q={'id':'eq.'+r['id'],'updated_at':'eq.'+r['guard_updated_at'],'status':'eq.'+r['before']['status']};patch={**r['patch'],'updated_at':datetime.now(timezone.utc).isoformat()}
 req=urllib.request.Request(env['SUPABASE_URL']+'/rest/v1/event_candidates?'+urllib.parse.urlencode(q),data=json.dumps(patch).encode(),headers=h,method='PATCH')
 with urllib.request.urlopen(req,timeout=60) as f:after=json.load(f)
 assert len(after)==1,'Concurrent candidate change; stop and re-review'
 with lock:
  with (p/'relink-actions.jsonl').open('a') as f:f.write(json.dumps({'id':r['id'],'before':r['before'],'applied':patch})+'\n')
with ThreadPoolExecutor(max_workers=6) as pool:list(pool.map(apply,patches))
print('Applied',len(patches),'repository-computed metadata patches; preserved explicit hold IDs',preserved,'; published-event writes: 0')
