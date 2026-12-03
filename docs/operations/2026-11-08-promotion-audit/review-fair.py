from pathlib import Path
import json,datetime,importlib.util
from zoneinfo import ZoneInfo
P=Path(__file__).parent
spec=importlib.util.spec_from_file_location('ops',P.parent/'2026-10-29-approval-workflow-review/review-actions.py');o=importlib.util.module_from_spec(spec);spec.loader.exec_module(o);o.OUT=P;o.JOURNAL=P/'actions.jsonl'
rows={r['id']:r for r in json.loads((P/'recovered-event_candidates.json').read_text())};fair=[rows[r['id']] for r in json.loads((P/'fair-new-candidates.json').read_text())]
holds={'Fresno Ag Expo':'CMS says 6:30am but official detail page says 7am. Confirm registration versus program start.','Valley Deaf Festival':'Official page says Jr Exhibit Building near Butler Gate, location metadata says Commerce Building. Confirm the room.','Fan-Verse Expo':'CMS dates December12/13 conflict with detail text December11/12; weekday/date labels also disagree. Confirm organizer schedule.'}
plan=[];held=[];duplicates=[]
for c in fair:
 if c['title'] in holds:
  held.append({'id':c['id'],'title':c['title'],'start':c['start_ts'],'url':c['source_url'],'reason':holds[c['title']]});continue
 if c['canonical_candidate_id']:
  duplicates.append({'id':c['id'],'title':c['title'],'event_id':c['matched_event_id']});continue
 assert c['status']=='pending_review' and not c['matched_event_id']
 e=dict(c['normalized_event']);e.update(venueLat=36.7311013,venueLng=-119.750295,venueAddress='1121 S Chance Ave',seriesId='series:fresno-fairgrounds',seriesName='Fresno Fairgrounds')
 title=e['title'];local=datetime.datetime.fromisoformat(e['startTs'].replace('Z','+00:00')).astimezone(ZoneInfo('America/Los_Angeles'))
 endhour=16;free=False;notes=''
 if title=='Fresno Flea Market':endhour=14;free=True;notes='Free admission. Parking is free Friday/Saturday and $3 Sunday. Weather permitting; only dates explicitly listed by the Fair are published.';e['category']='community'
 elif 'Museum OPEN' in title:free=True;e['category']='education';notes='Free admission; donations welcome. Open 10am–4pm on this listed date.'
 elif title.startswith('Gold Gulch'):endhour=18;e.update(priceMin=49,priceMax=55,isFree=False,currency='USD');notes='$49 online or $55 at the gate for participants age 6 and up. Free parking.';e['category']='community'
 elif title=='The Big Fresno Card Show':e.update(priceMin=5,priceMax=5,isFree=False,currency='USD');notes='$5 admission; children 12 and under free with paid admission. Free parking.';e['category']='community'
 elif title=='Drive Forward Expo':endhour=15;e['category']='community';notes='Open 9am–3pm. Activities in the Carnival Lot, Industry Commerce Building and Pavilion; check the source for registration and admission.'
 elif title=='Anime Wave':endhour=19 if local.weekday()==5 else 18;notes='Ticket prices vary; check the organizer. Parking $10.'
 elif title.startswith('Christmas in the Valley'):endhour=17;free=True;notes='Free admission; parking $10. Open 9am–5pm on each listed date.'
 else:raise AssertionError(title)
 if free:e.update(priceMin=0,priceMax=0,isFree=True,currency='USD')
 e['endTs']=local.replace(hour=endhour,minute=0,second=0,microsecond=0).astimezone(datetime.timezone.utc).isoformat().replace('+00:00','Z');e['priceNotes']=notes;e['descriptionText']=e.get('descriptionText','')+'\n\n'+notes
 plan.append({'id':c['id'],'event':e,'expected_updated_at':c['updated_at']})
assert len(plan)==26 and len(held)==4 and len(duplicates)==2
(P/'fair-approval-plan.json').write_text(json.dumps(plan,indent=2)+'\n');(P/'fair-holds.json').write_text(json.dumps(held,indent=2)+'\n');(P/'fair-existing-duplicates.json').write_text(json.dumps(duplicates,indent=2)+'\n')
audit=o.request('https://api.whatupfresno.com/review/candidates/pre-approve-audit');assert audit['ok'];assert not any(i['severity']=='error' and i.get('candidateId') in {e['id'] for e in plan} for i in audit['data']['issues'])
results=[]
for entry in plan:
 c=o.get('event_candidates',entry['id']);assert c['updated_at']==entry['expected_updated_at'] and c['status']=='pending_review' and not c['matched_event_id'] and not c['canonical_candidate_id']
 e=entry['event'];notes='User authorized November8 Fairgrounds publication. Manually verified official API/detail schedule, venue pin, admission and parent. AI unavailable; no AI inference used.'
 result=o.api('/candidates/'+c['id']+'/approve',{'event':e,'notes':notes,'reviewedBy':'codex-user-authorized-2026-11-08'},'publish-reviewed-fairgrounds');assert result['ok'];published=result['data']['event'];fp=o.fingerprints(e);fresh=o.get('events',published['id']);o.guarded_patch('events',fresh,{'occurrence_key':fp['occurrenceKey']},'preserve-reviewed-fair-performance-identity')
 results.append({'candidate_id':c['id'],'event_id':published['id'],'title':e['title'],'start':e['startTs']});(P/'applied-fair-approvals.json').write_text(json.dumps(results,indent=2)+'\n');print(len(results),'/',len(plan),e['title'],flush=True)
for h in held:
 c=o.get('event_candidates',h['id']);o.guarded_patch('event_candidates',c,{'review_notes':'HELD November8 manual review: '+h['reason'],'reviewed_by':'codex-user-authorized-2026-11-08','reviewed_at':o.now()},'hold-fair-source-conflict')
for ident in ['0a3ea6fa-f30e-4de1-b4d5-689620277cc4','d16c9ccc-7423-466f-a0da-68189a098f17']:
 c=o.get('event_candidates',ident);assert c['status']=='duplicate';o.guarded_patch('event_candidates',c,{'status':'rejected','review_notes':(c.get('review_notes') or '')+' November8: reaffirm earlier rejection; occurrence linking must not override it.','reviewed_by':'codex-user-authorized-2026-11-08','reviewed_at':o.now()},'preserve-prior-rejection')
print('Completed26 Fairgrounds approvals;4 source conflicts held;2 existing publications retained;2 prior rejections restored.',flush=True)
