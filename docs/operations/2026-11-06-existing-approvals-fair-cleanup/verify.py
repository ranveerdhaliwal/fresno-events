"""Assert exact approved/archived scope and verify live publication visibility."""
from pathlib import Path
import collections, datetime, json, subprocess
from zoneinfo import ZoneInfo

OUT=Path(__file__).parent
load=lambda p:json.loads(p.read_text())
byid=lambda name:{r['id']:r for r in load(OUT/name)}
before=byid('before-event_candidates.json');after=byid('final-event_candidates.json')
oldpub=byid('before-events.json');published=byid('final-events.json')
applied=load(OUT/'applied-approvals.json');archived=set(load(OUT/'archived-fair-ids.json'))
approved={r['candidate_id'] for r in applied};newpub={r['event_id'] for r in applied}
sources={'api:fresno-library','api:fresno-state-arts','scrape:fresnophil.org'}
protected=[i for i,r in before.items() if r['source'] in sources]
assert len(protected)==174 and all(before[i]==after[i] for i in protected)
assert set(before)==set(after)
changed={i for i,r in before.items() if r!=after[i]}
assert changed==approved|archived
assert len(approved)==3 and len(archived)==431 and not approved&archived
assert all(after[i]['status']=='rejected' for i in archived)
assert all(after[r['candidate_id']]['status']=='approved' and after[r['candidate_id']]['matched_event_id']==r['event_id'] and published[r['event_id']]['status']=='scheduled' for r in applied)
assert set(published)-set(oldpub)==newpub and set(oldpub)<=set(published)
changes=[i for i,e in oldpub.items() if e!=published[i]]
assert not changes,('Existing publication changed',changes)
def status(slug):
 return int(subprocess.check_output(['curl','-q','-sS','--connect-timeout','8','--max-time','30','-o','/dev/null','-w','%{http_code}','https://api.whatupfresno.com/events/'+slug],text=True))
visibility={r['event_id']:status(published[r['event_id']]['slug']) for r in applied}
assert all(value==200 for value in visibility.values())
calendar=json.loads(subprocess.check_output(['curl','-q','-fsS','--connect-timeout','8','--max-time','30','https://api.whatupfresno.com/events/calendar?year=2026&month=11'],text=True))
assert calendar['ok'];(OUT/'live-calendar.json').write_text(json.dumps(calendar,indent=2)+'\n')
parse=lambda v:datetime.datetime.fromisoformat(v.replace('Z','+00:00'));now=parse(calendar['data']['generatedAt']);pac=ZoneInfo('America/Los_Angeles')
expected=collections.Counter(parse(r['start_ts']).astimezone(pac).date().isoformat() for r in published.values() if r['status']=='scheduled' and parse(r['start_ts'])>=now)
days=[d for d in calendar['data']['days'] if d['isoDate'].startswith('2026-11-')]
differences=[{'date':d['isoDate'],'public':d['total'],'database':expected[d['isoDate']]} for d in days if d['total']!=expected[d['isoDate']]]
assert not differences
audit=load(OUT/'audit-after.json')['data']['summary'];assert audit['errors']==0
result={'checked_at':calendar['data']['generatedAt'],'approved_existing_source_events':len(applied),'public_visibility_http_statuses':visibility,'new_source_candidates_unchanged':len(protected),'expired_fair_records_rejected':len(archived),'only_authorized_candidate_rows_changed':True,'all_existing_publications_exactly_unchanged':True,'publications_deleted':0,'new_publications':len(newpub),'pre_approve_audit':audit,'november_daily_disagreements':differences,'november_upcoming_count':sum(d['total'] for d in days)}
(OUT/'verification.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result,indent=2))
