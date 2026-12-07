from pathlib import Path
import importlib.util,json,concurrent.futures
OUT=Path(__file__).parent
spec=importlib.util.spec_from_file_location('ops',OUT.parent/'2026-10-29-approval-workflow-review/review-actions.py');ops=importlib.util.module_from_spec(spec);spec.loader.exec_module(ops);ops.OUT=OUT;ops.JOURNAL=OUT/'actions.jsonl'
plan=json.loads((OUT.parent/'2026-10-29-approval-workflow-review/review-plan.json').read_text());held=[x for x in plan['entries'] if x['action']=='hold'];assert len(held)==27
baseline={r['id']:r for r in json.loads((OUT/'before-event_candidates.json').read_text())}
for x in held:assert baseline[x['id']]['status']=='pending_review'
(OUT/'rejections.json').write_text(json.dumps(held,indent=2)+'\n')
def reject(x):
 row=ops.get('event_candidates',x['id']);assert row==baseline[x['id']]
 result=ops.api('/candidates/'+x['id']+'/reject',{'reviewedBy':'codex-user-authorized-2026-10-29','notes':'User explicitly authorized rejecting the 27 held listings from the preceding reviewed batch. '+x['notes']},'reject-exact-held-27');assert result['ok'];print('Rejected',x['id'],flush=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:list(pool.map(reject,held))
print('All exact 27 rejected.',flush=True)
