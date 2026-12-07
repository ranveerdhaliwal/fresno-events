"""Undo the automatic approval marker on one newly collected, unreviewed source row.
The published ABBA event is never modified; expose the different Beatles time for review.
"""
from pathlib import Path
from datetime import datetime,timezone
import json,urllib.request,urllib.parse
p=Path(__file__).parent;root=p.parents[2];cid='43166831-f82b-46fa-84cc-adc564722915';eid='794f851c-d6b0-43b2-9b25-1e1e7e39b07f';baseline={r['id'] for r in json.load(open(p/'before-event_candidates.json'))};assert cid not in baseline
r=next(r for r in json.load(open(p/'after-event_candidates.json')) if r['id']==cid);event=next(e for e in json.load(open(p/'after-events.json')) if e['id']==eid)
assert r['status']=='approved' and r['matched_event_id']==eid and r['occurrence_id']!=event['occurrence_id']
assert 'Beatles' in r['title'] and 'ABBA' in event['title']
a=datetime.fromisoformat(r['start_ts'].replace('Z','+00:00'));b=datetime.fromisoformat(event['start_ts'].replace('Z','+00:00'));assert abs((a-b).total_seconds())==8100
assert any(json.loads(l)['id']==cid for l in (p/'relink-actions.jsonl').read_text().splitlines()),'Only undo this run own newly created marker'
env={}
for line in (root/'workers/ingest/.dev.vars').read_text().splitlines():
 if '=' in line and not line.startswith('#'):
  k,v=line.split('=',1);env[k]=v.strip().strip('"')
assert env['SUPABASE_URL']=='https://mrfkpvbvgzbtcutulfnc.supabase.co'
h={'apikey':env['SUPABASE_SERVICE_ROLE_KEY'],'Authorization':'Bearer '+env['SUPABASE_SERVICE_ROLE_KEY'],'Content-Type':'application/json','Prefer':'return=representation'}
patch={'status':'awaiting_enrichment','matched_event_id':None,'canonical_candidate_id':None,'review_notes':None,'updated_at':datetime.now(timezone.utc).isoformat()}
q={'id':'eq.'+cid,'status':'eq.approved','matched_event_id':'eq.'+eid,'updated_at':'eq.'+r['updated_at']}
req=urllib.request.Request(env['SUPABASE_URL']+'/rest/v1/event_candidates?'+urllib.parse.urlencode(q),data=json.dumps(patch).encode(),headers=h,method='PATCH')
with urllib.request.urlopen(req,timeout=60) as f:after=json.load(f)
assert len(after)==1
(p/'candlelight-link-correction.json').write_text(json.dumps({'id':cid,'before':{k:r.get(k) for k in patch},'applied':patch,'reason':'Different programs and performances 135 minutes apart; undo own new automatic marker and keep new source unreviewed','published_event_writes':0},indent=2)+'\n')
print('Cleared incorrect new Beatles-to-ABBA link; published ABBA event unchanged')
