"""Explicit, journaled approval of three existing-source rows and expiry cleanup.

No source collection, broad approval, published-event deletion, or relinking.
"""
from pathlib import Path
import collections, csv, datetime, importlib.util, json
from zoneinfo import ZoneInfo

OUT=Path(__file__).parent
PRIOR=OUT.parent/'2026-11-06-promotion-review'
spec=importlib.util.spec_from_file_location('review_ops',OUT.parent/'2026-10-29-approval-workflow-review/review-actions.py')
ops=importlib.util.module_from_spec(spec);spec.loader.exec_module(ops)
ops.OUT=OUT;ops.JOURNAL=OUT/'actions.jsonl'
load=lambda p:json.loads(p.read_text())
save=lambda name,value:(OUT/name).write_text(json.dumps(value,indent=2)+'\n')
before={r['id']:r for r in load(OUT/'before-event_candidates.json')}
prior={r['id']:r for r in load(PRIOR/'final-event_candidates.json')}
instant=lambda value:datetime.datetime.fromisoformat(value.replace('Z','+00:00'))
now=datetime.datetime.now(datetime.timezone.utc)
sources={'api:fresno-library','api:fresno-state-arts','scrape:fresnophil.org'}
active={'pending_review','needs_changes','awaiting_enrichment'}
def fair(row):
 e=row['normalized_event']
 return row['source']=='scrape:www.fresnofair.com' or e.get('venueName') in {'Big Fresno Fair','Fresno Fairgrounds','Paul Paul Theatre'} or str(e.get('seriesId','')).startswith(('series:bigfresnofair:','series:fresno-fairgrounds'))

entries=[e for e in load(PRIOR/'recommended-plan.json')['entries'] if e['proposed_event']['source'] not in sources]
assert {e['id'] for e in entries}=={'2180c085-d200-48f3-98c4-b00280002077','346a00cb-bceb-4c7d-b9f6-98774428aadf','dd2036f1-f425-455a-a269-7a98a04fb483'}
expired=[r for r in before.values() if fair(r) and r['status'] in active and instant(r['normalized_event'].get('endTs') or r['start_ts'])<now and instant(r['start_ts'])<now]
assert len(expired)==431
assert not any(fair(r) and r['status'] in active and r not in expired for r in before.values())
assert all(r['source'] not in sources for r in expired)
for e in entries:
 r=before[e['id']]
 assert r['status']==e['expected_status']=='pending_review'
 assert r['normalized_event']==prior[r['id']]['normalized_event']
 assert r['updated_at']==e['expected_updated_at']
 assert not r.get('matched_event_id') and not r.get('canonical_candidate_id')
 assert instant(e['proposed_event']['startTs'])>now
 assert not fair(r)

save('approved-plan.json',entries)
save('expired-fair-plan.json',[{'id':r['id'],'title':r['title'],'source':r['source'],'expected_status':r['status'],'expected_updated_at':r['updated_at'],'start_ts':r['start_ts'],'end_ts':r['normalized_event'].get('endTs'),'matched_event_id':r.get('matched_event_id')} for r in expired])
audit=ops.request('https://api.whatupfresno.com/review/candidates/pre-approve-audit')
assert audit['ok'];save('audit-before.json',audit)
assert not any(i['severity']=='error' and i.get('candidateId') in {e['id'] for e in entries} for i in audit['data']['issues'])

applied=[]
for e in entries:
 r=ops.get('event_candidates',e['id'])
 assert r['updated_at']==before[r['id']]['updated_at'] and r['status']=='pending_review'
 normalized=e['proposed_event'];fp=ops.fingerprints(normalized)
 notes='User explicitly authorized November6 approval of the recommended existing-source candidates, excluding all three new sources. Reviewed structured source data; no new AI inference succeeded in the preceding run.'
 r=ops.guarded_patch('event_candidates',r,{'normalized_event':normalized,'title':normalized['title'],'start_ts':normalized['startTs'],'venue_name':normalized['venueName'],'occurrence_key':fp['occurrenceKey'],'url_key':fp.get('urlKey'),'review_notes':notes},'user-approved-existing-source-metadata')
 result=ops.api(f'/candidates/{r["id"]}/approve',{'event':normalized,'notes':notes,'reviewedBy':'codex-user-authorized-2026-11-06'},'user-approved-existing-source-publication')
 assert result['ok'];event_id=result['data']['event']['id']
 published=ops.get('events',event_id)
 patch={'occurrence_key':fp['occurrenceKey']}
 if normalized.get('doorsTs'):patch['doors_ts']=normalized['doorsTs']
 ops.guarded_patch('events',published,patch,'user-approved-existing-source-published-metadata')
 applied.append({'candidate_id':r['id'],'event_id':event_id,'title':normalized['title'],'completed_at':ops.now()})
 save('applied-approvals.json',applied)
 print('Approved',normalized['title'],event_id,flush=True)

archived=[]
for offset in range(0,len(expired),25):
 batch=expired[offset:offset+25]
 patch={'status':'rejected','review_notes':'User authorized November6 expiry cleanup of the held Fair/Fairgrounds backlog. Official 2026 Big Fresno Fair ended October18; this occurrence ended before November6. Archived from the review queue without changing its existing publication, series, or occurrence links. Original review state is saved in the operation journal and before snapshot.','reviewed_at':ops.now(),'reviewed_by':'codex-user-authorized-2026-11-06','updated_at':ops.now()}
 for r in batch:ops.record({'state':'intent','action':'user-authorized-expired-fair-review-cleanup','table':'event_candidates','id':r['id'],'before':{k:r.get(k) for k in patch},'patch':patch,'guard_updated_at':r['updated_at']})
 guards=','.join(f'and(id.eq.{r["id"]},updated_at.eq.{r["updated_at"]})' for r in batch)
 result=ops.db('event_candidates',{'or':'('+guards+')','status':'in.(pending_review,needs_changes,awaiting_enrichment)','select':'id,status,updated_at'},'PATCH',patch)
 for r in result:ops.record({'state':'applied','action':'user-authorized-expired-fair-review-cleanup','id':r['id'],'patch':patch})
 archived.extend(r['id'] for r in result);save('archived-fair-ids.json',archived)
 assert {r['id'] for r in result}=={r['id'] for r in batch},'Concurrent modification: inspect journal before continuing'
 print('Archived expired Fair/Fairgrounds review entries',len(archived),'/',len(expired),flush=True)

save('execution-summary.json',{'completed_at':ops.now(),'approvals':len(applied),'new_sources_approved':0,'expired_fair_review_records_rejected':len(archived),'previously_matched_to_published':sum(bool(r.get('matched_event_id')) for r in expired),'previous_statuses':dict(collections.Counter(r['status'] for r in expired)),'published_rows_deleted':0})
