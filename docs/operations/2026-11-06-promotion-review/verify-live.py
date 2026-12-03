"""Read-only verification of exact authorized actions and public calendar."""
from collections import Counter
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo
import csv, hashlib, importlib.util, json

OUT=Path(__file__).parent
ROOT=OUT.parents[2]
load=lambda p:json.loads(p.read_text())
byid=lambda p:{r['id']:r for r in load(p)}
before=byid(OUT/'approved-events.json')
events=byid(OUT/'final-events.json')
old=byid(OUT/'approved-event_candidates.json')
candidates=byid(OUT/'final-event_candidates.json')
spec=importlib.util.spec_from_file_location('read_only_ops',OUT.parent/'2026-10-29-approval-workflow-review/review-actions.py')
ops=importlib.util.module_from_spec(spec);spec.loader.exec_module(ops)
ops.OUT=OUT;ops.JOURNAL=OUT/'actions.jsonl'
applied=load(OUT/'applied-results.json')
rejected=list(csv.DictReader((OUT.parent/'2026-11-04-promotion-review/recommend-rejection.csv').open()))
prior=load(OUT.parent/'2026-10-29-pin-duplicate-cleanup/rejections.json')
hidden=['78638ac5-c3ef-45f6-a922-7e346bce58ff','defee161-3791-45d5-8435-d2c67e5074f8']
def fair(row):
 e=row['normalized_event']
 return row['source']=='scrape:www.fresnofair.com' or e.get('venueName') in {'Big Fresno Fair','Fresno Fairgrounds','Paul Paul Theatre'} or str(e.get('seriesId','')).startswith(('series:bigfresnofair:','series:fresno-fairgrounds'))
def public(path):
 import subprocess
 reply=subprocess.run(['curl','-q','-fsS','--connect-timeout','8','--max-time','30','https://api.whatupfresno.com'+path],capture_output=True,text=True,check=True)
 return json.loads(reply.stdout)
def public_status(slug):
 import subprocess
 return int(subprocess.check_output(['curl','-q','-sS','--connect-timeout','8','--max-time','30','-o','/dev/null','-w','%{http_code}','https://api.whatupfresno.com/events/'+slug],text=True))
calendar=public('/events/calendar?year=2026&month=11')
assert calendar['ok']
(OUT/'live-calendar.json').write_text(json.dumps(calendar,indent=2)+'\n')
instant=lambda v:datetime.fromisoformat(v.replace('Z','+00:00'))
now=instant(calendar['data']['generatedAt']);pac=ZoneInfo('America/Los_Angeles')
scheduled=[e for e in events.values() if e['status']=='scheduled']
upcoming=Counter(instant(e['start_ts']).astimezone(pac).date().isoformat() for e in scheduled if instant(e['start_ts'])>=now)
days=[d for d in calendar['data']['days'] if d['isoDate'].startswith('2026-11-')]
changes=[i for i,e in before.items() if {k:v for k,v in e.items() if k not in {'updated_at','last_seen_at','venues'}}!={k:v for k,v in events[i].items() if k not in {'updated_at','last_seen_at','venues'}}]
fair_changes=[i for i,e in old.items() if fair(e) and (e['status'],e.get('canonical_candidate_id'),e['normalized_event'].get('seriesId'))!=(candidates[i]['status'],candidates[i].get('canonical_candidate_id'),candidates[i]['normalized_event'].get('seriesId'))]
source_counts={}
for source in ['api:fresno-library','api:fresno-state-arts','scrape:fresnophil.org']:
 rows=[r for r in candidates.values() if r['source']==source]
 keys=[r['source_event_id'] for r in rows]
 source_counts[source]={'collected':len(rows),'statuses':dict(Counter(r['status'] for r in rows)),'duplicate_provider_ids':len(keys)-len(set(keys)),'missing_pins':sum(not all(isinstance(r['normalized_event'].get(k),(float,int)) and r['normalized_event'][k] for k in ['venueLat','venueLng']) for r in rows),'series_groups':len({r['normalized_event']['seriesId'] for r in rows if r['normalized_event'].get('seriesId')})}
protected=load(OUT/'protected-source-hashes.json')
result={
 'checked_at':calendar['data']['generatedAt'],
 'applied_batch_publications_scheduled':sum(events[r['event_id']]['status']=='scheduled' for r in applied),
 'applied_batch_candidates_reopened':[{'id':r['candidate_id'],'status':candidates[r['candidate_id']]['status'],'title':r['title']} for r in applied if candidates[r['candidate_id']]['status']!='approved'],
 'authorized_rejections_reopened':[r['id'] for r in rejected if candidates[r['id']]['status']!='rejected'],
 'older_27_rejections_reopened':[r['id'] for r in prior if candidates[r['id']]['status']!='rejected'],
 'hidden_statuses':{i:events[i]['status'] for i in hidden},
 'hidden_public_http_statuses':{i:public_status(events[i]['slug']) for i in hidden},
 'preserved_nonpublic_states':all(events[i]['status']==e['status'] for i,e in before.items() if e['status'] in {'cancelled','superseded','unpublished'}),
 'fair_review_state_or_series_changes':fair_changes,
 'held_fair_candidates':sum(fair(r) and r['status'] in {'pending_review','needs_changes','awaiting_enrichment'} for r in candidates.values()),
 'new_publications_during_ingestion':len(set(events)-set(before)),
 'published_content_changes_during_ingestion':changes,
 'all_published_ids_retained':set(before)<=set(events),
 'november_upcoming_public_count':sum(d['total'] for d in days),
 'november_daily_disagreements':[{'date':d['isoDate'],'public':d['total'],'database':upcoming[d['isoDate']]} for d in days if d['total']!=upcoming[d['isoDate']]],
 'sources':source_counts,
 'protected_files_unchanged':{f:hashlib.sha256((ROOT/f).read_bytes()).hexdigest()==h for f,h in protected.items()},
 'ingest_runs_still_running':ops.db('ingest_runs',{'select':'id,status,started_at','status':'eq.running','order':'started_at.desc','limit':'30'})
}
(OUT/'live-verification.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result,indent=2))
