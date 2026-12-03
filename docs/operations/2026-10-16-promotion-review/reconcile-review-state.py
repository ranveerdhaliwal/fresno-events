"""Repair review metadata lost to the old server-truncated existing-row lookup.
No published-event writes. Restore only previously decided, unchanged payloads;
changed published payloads remain needs_changes. Every row is guarded by updated_at.
"""
from pathlib import Path
from datetime import datetime,timezone
from concurrent.futures import ThreadPoolExecutor
from threading import Lock
import json,urllib.request,urllib.parse
p=Path(__file__).parent;root=p.parents[2];before={r['id']:r for r in json.load(open(p/'before-event_candidates.json'))};rows=json.load(open(p/'after-collection-event_candidates.json'));events={r['id']:r for r in json.load(open(p/'after-collection-events.json'))};runs={r['id'] for r in json.load(open(p/'after-collection-ingest_runs.json'))};plan=[]
for r in rows:
 b=before.get(r['id'])
 if not b or r['run_id'] not in runs or r['canonical_candidate_id'] or r['status'] not in ['pending_review','awaiting_enrichment']:continue
 patch={};kind=''
 if b['status']=='rejected' and r['content_fingerprint']==b['content_fingerprint']:
  kind='restore_unchanged_prior_rejection'
 elif b['status'] in ['approved','needs_changes'] and b['matched_event_id'] in events:
  if b['status']=='approved' and r['content_fingerprint']==b['content_fingerprint'] and r['source']!='scrape:www.fresnofair.com':kind='restore_unchanged_prior_approval'
  else:
   kind='retain_published_listing_as_update';patch={'matched_event_id':b['matched_event_id'],'status':'needs_changes'}
 if kind.startswith('restore_unchanged'):
  patch={k:b[k] for k in ['status','normalized_event','title','venue_name','start_ts','review_notes','reviewed_at','reviewed_by','matched_event_id','occurrence_id','occurrence_key','url_key','confidence_score','suggested_priority','raw_payload','canonical_candidate_id']}
 if patch:plan.append({'id':r['id'],'kind':kind,'before':{k:r.get(k) for k in patch},'guard_status':r['status'],'guard_updated_at':r['updated_at'],'patch':patch})
# Preserve stage information independently of the longer detail-page description.
stages={}
for day in json.load(open(p/'fair-official-api.json'))['d']['Days']:
 mm,dd,yyyy=day['DateString'].split('/')
 for slot in day.get('Times',[]):
  for item in slot.get('Items',[]):
   loc=(item.get('Locations') or [{}])[0].get('Name','').strip()
   if loc:stages[f'venue:big-fresno-fair:{item["EventID"]}:{yyyy}-{mm.zfill(2)}-{dd.zfill(2)}']=loc
for r in rows:
 if r['source']!='scrape:www.fresnofair.com' or r['status'] not in ['pending_review','needs_changes']:continue
 n=r['normalized_event'];stage=stages.get(':'.join(r['source_event_id'].split(':')[:4]))
 if stage and not n.get('descriptionText','').startswith('Location at the Fair:'):
  norm={**n,'descriptionText':f'Location at the Fair: {stage}.\n\n'+n.get('descriptionText','')}
  plan.append({'id':r['id'],'kind':'preserve_fair_stage','before':{'normalized_event':n},'guard_status':r['status'],'guard_updated_at':r['updated_at'],'patch':{'normalized_event':norm}})
(p/'review-state-repair-plan.json').write_text(json.dumps(plan,indent=2)+'\n')
env={}
for line in (root/'workers/ingest/.dev.vars').read_text().splitlines():
 if '=' in line and not line.startswith('#'):
  k,v=line.split('=',1);env[k]=v.strip().strip('"')
assert env['SUPABASE_URL']=='https://mrfkpvbvgzbtcutulfnc.supabase.co'
headers={'apikey':env['SUPABASE_SERVICE_ROLE_KEY'],'Authorization':'Bearer '+env['SUPABASE_SERVICE_ROLE_KEY'],'Content-Type':'application/json','Prefer':'return=representation'};lock=Lock()
def apply(r):
 patch={**r['patch'],'updated_at':datetime.now(timezone.utc).isoformat()}
 params={'id':'eq.'+r['id'],'status':'eq.'+r['guard_status'],'updated_at':'eq.'+r['guard_updated_at']}
 req=urllib.request.Request(env['SUPABASE_URL']+'/rest/v1/event_candidates?'+urllib.parse.urlencode(params),data=json.dumps(patch).encode(),headers=headers,method='PATCH')
 with urllib.request.urlopen(req,timeout=60) as f:result=json.load(f)
 assert len(result)==1,'Concurrent candidate change; stop and review'
 with lock:
  with (p/'review-state-repairs.jsonl').open('a') as f:f.write(json.dumps({'id':r['id'],'kind':r['kind'],'before':r['before'],'applied':patch})+'\n')
with ThreadPoolExecutor(max_workers=6) as pool:list(pool.map(apply,plan))
from collections import Counter
print('Review-state repairs',dict(Counter(r['kind'] for r in plan)),'no published-event writes')
