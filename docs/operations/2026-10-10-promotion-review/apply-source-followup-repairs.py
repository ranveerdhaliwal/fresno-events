"""Guarded cloud-dev repairs for this run; never approve or write published events."""
from pathlib import Path
import json, urllib.request, urllib.parse
from datetime import datetime,timezone
p=Path(__file__).parent;root=p.parents[2];env={}
for line in (root/'workers/ingest/.dev.vars').read_text().splitlines():
 if '=' in line and not line.startswith('#'):
  k,v=line.split('=',1);env[k]=v.strip().strip('"')
assert env['SUPABASE_URL']=='https://mrfkpvbvgzbtcutulfnc.supabase.co'
headers={'apikey':env['SUPABASE_SERVICE_ROLE_KEY'],'Authorization':'Bearer '+env['SUPABASE_SERVICE_ROLE_KEY'],'Content-Type':'application/json','Prefer':'return=representation'}
def req(table,params,method='GET',data=None):
 url=env['SUPABASE_URL']+'/rest/v1/'+table+'?'+urllib.parse.urlencode(params)
 return json.load(urllib.request.urlopen(urllib.request.Request(url,headers=headers,method=method,data=json.dumps(data).encode() if data is not None else None),timeout=60))
def journal(action,data):
 with (p/'source-followup-repairs.jsonl').open('a') as f:f.write(json.dumps({'action':action,**data})+'\n')
old={r['id']:r for r in json.load(open(p/'before-fixes-event_candidates.json'))}
current=json.load(open(p/'post-crash-event_candidates.json'))
target=[r for r in current if r['source']=='scrape:www.savemartcenter.com' and r['run_id']=='d956f7de-a830-4307-8b7f-5561d609a6c5' and r['id'] in old]
assert len(target)==9
for r in target:
 assert old[r['id']]['status'] in ['approved','needs_changes'] and r['matched_event_id']==old[r['id']]['matched_event_id']
 if r['status']=='needs_changes':continue
 assert r['status']=='pending_review' and r['canonical_candidate_id'] is None
 result=req('event_candidates',{'id':'eq.'+r['id'],'status':'eq.pending_review','matched_event_id':'eq.'+r['matched_event_id']},'PATCH',{'status':'needs_changes','updated_at':datetime.now(timezone.utc).isoformat()})
 assert len(result)==1 or req('event_candidates',{'id':'eq.'+r['id']})[0]['status']=='needs_changes'
 journal('restore_save_mart_update_status',{'id':r['id'],'before_status':r['status'],'after_status':'needs_changes'})
print('Verified nine existing Save Mart listings remain unapproved updates',flush=True)
runid='c62d3e3e-3973-4bc6-9a91-d8bc1131834c';run=req('ingest_runs',{'id':'eq.'+runid})[0]
if run['status']=='running':
 result=req('ingest_runs',{'id':'eq.'+runid,'status':'eq.running'},'PATCH',{'status':'failed','finished_at':datetime.now(timezone.utc).isoformat(),'errors_count':1,'metrics':{'reason':'Local worker reload aborted this owned Save Mart repair request with HTTP 503; superseded by completed corrected run d956f7de-a830-4307-8b7f-5561d609a6c5'}})
 assert len(result)==1;journal('close_aborted_source_run',{'id':runid,'status':'failed'})
plan=json.load(open(p/'fair-missing-performance-plan.json'));row=plan['row']
assert row['status']=='awaiting_enrichment' and row['normalized_event']['seriesId']=='series:bigfresnofair:2026'
existing=req('event_candidates',{'source':'eq.'+row['source'],'source_event_id':'eq.'+row['source_event_id']})
if not existing:
 now=datetime.now(timezone.utc).isoformat()
 if not req('ingest_runs',{'id':'eq.'+plan['runId']}):
  req('ingest_runs',{},'POST',{'id':plan['runId'],'source':'fair-performance-repair','started_at':now,'finished_at':now,'status':'completed','events_found':1,'metrics':{'mode':'targeted_missing_showing','evidence':'source-checks/fair-repair-api.json','published':0}})
 result=req('event_candidates',{},'POST',row);assert len(result)==1;journal('create_missing_fair_showing',{'id':result[0]['id'],'source_event_id':row['source_event_id'],'start_ts':row['start_ts'],'status':result[0]['status']})
 print('Created held Fair showing',result[0]['id'],flush=True)
else:print('Missing Fair showing already saved',existing[0]['id'],flush=True)
