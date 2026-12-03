from pathlib import Path
import importlib.util,json,concurrent.futures,collections,hashlib,csv
OUT=Path(__file__).parent
s=importlib.util.spec_from_file_location('ops', OUT/'review-actions.py');ops=importlib.util.module_from_spec(s);s.loader.exec_module(ops)
plan=json.loads((OUT/'review-plan.json').read_text());ids=set(json.loads((OUT/'cohort-ids.json').read_text()));assert len(ids)==122 and {e['id'] for e in plan['entries']}==ids
baseline={r['id']:r for r in json.loads((OUT/'before-event_candidates.json').read_text())}
approvals={e['id'] for e in plan['entries'] if e['action']=='approve'}
audit=json.loads((OUT/'pre-approve-audit-full-proposed.json').read_text());assert not [i for i in audit['issues'] if i['candidateId'] in approvals]
# Refuse any unreviewed concurrent change, and retain a complete baseline before the first mutation.
for ident in ids:
 row=ops.get('event_candidates',ident)
 assert row==baseline[ident], f'Concurrent change since review: {ident}'
print('All 122 candidate snapshots unchanged; all 92 approval audit checks clean.',flush=True)
for e in plan['entries']:
 if e['action']=='hold':ops.record({'state':'held','id':e['id'],'reason':e['notes']})
def apply(e):
 ops.execute_entries([e]);return e['id']
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
 futures={pool.submit(apply,e):e for e in plan['entries'] if e['action']=='approve'}
 try:
  for index,f in enumerate(concurrent.futures.as_completed(futures),1):print('Approved',index,'of',len(approvals),f.result(),flush=True)
 except BaseException:
  for f in futures:f.cancel()
  raise
for e in plan['entries']:
 if e['action']=='duplicate':apply(e);print('Linked duplicate',e['id'],flush=True)
print('Explicit review plan completed.',flush=True)
