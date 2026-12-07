from pathlib import Path
import json,urllib.request,urllib.parse
p=Path(__file__).parent;root=p.parents[2];env={}
for line in (root/'workers/ingest/.dev.vars').read_text().splitlines():
 if '=' in line and not line.startswith('#'):
  k,v=line.split('=',1);env[k]=v.strip().strip('"')
assert env['SUPABASE_URL']=='https://mrfkpvbvgzbtcutulfnc.supabase.co'
headers={'apikey':env['SUPABASE_SERVICE_ROLE_KEY'],'Authorization':'Bearer '+env['SUPABASE_SERVICE_ROLE_KEY'],'Content-Type':'application/json','Prefer':'return=representation'}
rows=[r for r in json.load(open(p/'pre-maintenance-event_candidates.json')) if r['status'] in ['pending_review','needs_changes'] and not r['normalized_event'].get('category')]
assert len(rows)==4
for r in rows:
 params={'id':'eq.'+r['id'],'status':'eq.'+r['status'],'updated_at':'eq.'+r['updated_at']}
 req=urllib.request.Request(env['SUPABASE_URL']+'/rest/v1/event_candidates?'+urllib.parse.urlencode(params),headers=headers,data=json.dumps({'review_notes':None}).encode(),method='PATCH')
 with urllib.request.urlopen(req,timeout=60) as f:result=json.load(f)
 assert len(result)==1
 with (p/'missing-category-reenrichment.jsonl').open('a') as f:f.write(json.dumps({'id':r['id'],'before_notes':r['review_notes'],'action':'clear stale marker so actual AI category/tags are rebuilt'})+'\n')
print('Queued four missing-category candidates for actual re-enrichment')
