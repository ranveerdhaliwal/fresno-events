"""User explicitly approved hiding these two publications on October 30."""
from pathlib import Path
import importlib.util,json,hashlib
OUT=Path(__file__).parent
spec=importlib.util.spec_from_file_location('ops',OUT.parent/'2026-10-29-approval-workflow-review/review-actions.py');ops=importlib.util.module_from_spec(spec);spec.loader.exec_module(ops);ops.OUT=OUT;ops.JOURNAL=OUT/'actions.jsonl'
proposal=json.loads((OUT.parent/'2026-10-29-pin-duplicate-cleanup/proposed-unpublish.json').read_text());assert len(proposal['entries'])==2
baseline={e['id']:e for e in json.loads((OUT/'before-events.json').read_text())}
for item in proposal['entries']:
 row=ops.get('events',item['event_id']);assert row['title']==item['title'] and row['status']=='scheduled'
 assert row=={k:v for k,v in baseline[row['id']].items() if k!='venues'}
 patch={'status':'unpublished','source_refs':{**row['source_refs'],'unpublished_reason':item['reason'],'unpublished_by':'codex-user-authorized-2026-10-30','unpublished_at':ops.now(),'time_unknown':'true'}}
 ops.guarded_patch('events',row,patch,'user-approved-hide-two-tba-publications')
 print('Hidden',row['id'],row['title'],flush=True)
proposal['state']='applied_user_authorized_2026-10-30';proposal['authorization']='User: yes hide those two then do another full promote all run';(OUT/'applied-unpublish.json').write_text(json.dumps(proposal,indent=2)+'\n')
protected=['packages/shared/src/index.ts','packages/shared/src/ingest-exclusions.test.ts','packages/shared/src/ingest-exclusions.ts','workers/ingest/src/ai.ts'];(OUT/'protected-source-hashes.json').write_text(json.dumps({f:hashlib.sha256(Path(f).read_bytes()).hexdigest() for f in protected},indent=2)+'\n')
