from pathlib import Path
import json,datetime,importlib.util
P=Path(__file__).parent
spec=importlib.util.spec_from_file_location('ops',P.parent/'2026-10-29-approval-workflow-review/review-actions.py');o=importlib.util.module_from_spec(spec);spec.loader.exec_module(o);o.OUT=P;o.JOURNAL=P/'actions.jsonl'
load=lambda p:json.loads(p.read_text());before={r['id']:r for r in load(P/'before-event_candidates.json')};prior={r['id']:r for r in load(P.parent/'2026-11-06-promotion-review/final-event_candidates.json')};now=datetime.datetime.now(datetime.timezone.utc);parse=lambda v:datetime.datetime.fromisoformat(v.replace('Z','+00:00'))
sources={'api:fresno-library','api:fresno-state-arts','scrape:fresnophil.org'}
allplan=[e for e in load(P.parent/'2026-11-06-promotion-review/recommended-plan.json')['entries'] if e['proposed_event']['source'] in sources]
plan=[e for e in allplan if parse(e['proposed_event']['startTs'])>now]
assert len(allplan)==154
for e in plan:
 r=before[e['id']];assert r['status']=='pending_review' and r['normalized_event']==prior[r['id']]['normalized_event'];assert not r.get('matched_event_id') and not r.get('canonical_candidate_id')
(P/'approval-plan.json').write_text(json.dumps(plan,indent=2)+'\n');(P/'expired-approval-skips.json').write_text(json.dumps([e['id'] for e in allplan if e not in plan],indent=2)+'\n')
a=o.request('https://api.whatupfresno.com/review/candidates/pre-approve-audit');(P/'audit-before.json').write_text(json.dumps(a,indent=2)+'\n');assert a['ok'];assert not any(x['severity']=='error' and x.get('candidateId') in {e['id'] for e in plan} for x in a['data']['issues'])
results=[]
for e in plan:
 r=o.get('event_candidates',e['id']);assert r['updated_at']==before[r['id']]['updated_at'];assert r['status']=='pending_review'
 event=e['proposed_event'];notes='User authorized November8 publication of reviewed new-source events. Verified structured source data. Unresolved and expired entries excluded.'
 result=o.api('/candidates/'+r['id']+'/approve',{'event':event,'notes':notes,'reviewedBy':'codex-user-authorized-2026-11-08'},'publish-reviewed-new-source');assert result['ok'];published=result['data']['event'];fp=o.fingerprints(event);fresh=o.get('events',published['id']);o.guarded_patch('events',fresh,{'occurrence_key':fp['occurrenceKey']},'preserve-reviewed-occurrence-identity')
 results.append({'candidate_id':r['id'],'event_id':published['id'],'title':event['title'],'source':event['source']});(P/'applied-approvals.json').write_text(json.dumps(results,indent=2)+'\n');print(len(results),'/',len(plan),event['title'],flush=True)
print('Completed',len(results),'approvals; expired skips',len(allplan)-len(plan),flush=True)
