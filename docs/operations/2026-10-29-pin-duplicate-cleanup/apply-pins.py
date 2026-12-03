from pathlib import Path
import json,importlib.util
OUT=Path(__file__).parent
spec=importlib.util.spec_from_file_location('ops',OUT.parent/'2026-10-29-approval-workflow-review/review-actions.py');ops=importlib.util.module_from_spec(spec);spec.loader.exec_module(ops);ops.OUT=OUT;ops.JOURNAL=OUT/'actions.jsonl'
entries=[
 {'venue_id':'aabe4909-c27f-4696-a811-e8f917f527a8','name':'Aquatics Center','lat':36.8148064,'lng':-119.7516787,'address':'Campus Dr','website':'https://gobulldogs.com/facilities/aquatics-center/9','event_ids':['08a20eb3-8253-4c0b-92f7-ed687b58c598']},
 {'venue_id':'3b9c736e-22dd-4a75-abaf-aec79d6421d8','name':'Margie Wright Diamond','lat':36.814919,'lng':-119.753052,'address':'5352-5378 N Cedar Ave','website':'https://gobulldogs.com/facilities/margie-wright-diamond/3','event_ids':['6223997f-63c3-462f-8f2a-363dc3179808','705877fd-d601-4ba8-910a-faf84fb21ddd']},
 {'venue_id':'5725c7cc-c0b3-4349-b02d-a0f06f0d5388','name':'Student Horse Center','lat':36.8137561,'lng':-119.7401431,'address':'2415 E San Ramon Ave','website':'https://gobulldogs.com/facilities/student-horse-center/7','event_ids':['defee161-3791-45d5-8435-d2c67e5074f8']}
]
(OUT/'pin-plan.json').write_text(json.dumps(entries,indent=2)+'\n')
for e in entries:
 venue=ops.get('venues',e['venue_id']);assert venue['name']==e['name'] and venue['city']=='Fresno' and venue['lat'] is None and venue['lng'] is None
 assert 36.81<e['lat']<36.82 and -119.76<e['lng']<-119.73
 ops.guarded_patch('venues',venue,{k:e[k] for k in ['lat','lng','address','website']},'verified-fresno-state-facility-pin')
 linked=ops.db('event_candidates',{'matched_event_id':'in.('+','.join(e['event_ids'])+')','select':'*'})
 for row in linked:
  assert row['status']!='rejected' and row['source']=='api:gobulldogs'
  normalized={**row['normalized_event'],'venueLat':e['lat'],'venueLng':e['lng'],'venueAddress':e['address']}
  ops.guarded_patch('event_candidates',row,{'normalized_event':normalized,'review_notes':(row.get('review_notes') or '')+' [manual] Verified named university facility using official facility page/campus map and Google point-of-interest geocode, October29.'},'preserve-verified-facility-pin-on-candidate')
 print('Verified venue pin',e['name'],'published records',len(e['event_ids']),flush=True)
