"""Apply reviewed repair metadata to the exact held Fair set; never publish it."""
from pathlib import Path
import json, urllib.request, urllib.parse
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor
from threading import Lock

root = Path('/home/ranveer/app/fresno-events')
out = Path(__file__).parent
env = {}
for line in (root / 'workers/ingest/.dev.vars').read_text().splitlines():
    if '=' in line and not line.startswith('#'):
        key, value = line.split('=', 1)
        env[key] = value.strip().strip('"')
assert env['SUPABASE_URL'] == 'https://mrfkpvbvgzbtcutulfnc.supabase.co'
headers = {'apikey': env['SUPABASE_SERVICE_ROLE_KEY'], 'Authorization': 'Bearer ' + env['SUPABASE_SERVICE_ROLE_KEY'],
           'Content-Type': 'application/json', 'Prefer': 'return=representation'}
plan = json.loads((out / 'fair-repair-plan.json').read_text())
assert plan['targets'] == 374
done = {json.loads(line)['id'] for line in (out / 'fair-repair-actions.jsonl').read_text().splitlines()} if (out / 'fair-repair-actions.jsonl').exists() else set()
lock = Lock()
completed = len(done)
def apply(patch):
    global completed
    if patch['id'] in done: return
    patch = dict(patch)
    before = patch.pop('before')
    candidate_id = patch.pop('id')
    assert patch['status'] in ['pending_review', 'needs_changes', 'duplicate']
    assert patch['normalized_event']['seriesId'] == plan['parent']
    params = {'id': 'eq.' + candidate_id, 'source': 'eq.scrape:www.fresnofair.com', 'status': 'eq.' + before['status']}
    patch['updated_at'] = datetime.now(timezone.utc).isoformat()
    url = env['SUPABASE_URL'] + '/rest/v1/event_candidates?' + urllib.parse.urlencode(params)
    request = urllib.request.Request(url, data=json.dumps(patch).encode(), headers=headers, method='PATCH')
    result = json.load(urllib.request.urlopen(request, timeout=60))
    if not result:
        # Recover a request completed just before an interruption without republishing.
        check = urllib.request.Request(env['SUPABASE_URL'] + '/rest/v1/event_candidates?' +
            urllib.parse.urlencode({'id': 'eq.' + candidate_id}), headers=headers)
        result = json.load(urllib.request.urlopen(check, timeout=60))
        assert len(result) == 1 and all(result[0].get(k) == v for k, v in patch.items() if k != 'updated_at'), 'Concurrent change; stop and review'
    assert len(result) == 1 and result[0]['id'] == candidate_id
    with lock:
        with (out / 'fair-repair-actions.jsonl').open('a') as stream:
            stream.write(json.dumps({'id': candidate_id, 'before': before,
                'after': {key: result[0][key] for key in ['status', 'occurrence_id', 'canonical_candidate_id', 'matched_event_id']}}) + '\n')
        completed += 1
        if completed % 25 == 0: print(completed, candidate_id, result[0]['status'], flush=True)
with ThreadPoolExecutor(max_workers=8) as pool:
    list(pool.map(apply, plan['patches']))
print('Repaired', plan['targets'], 'Fair candidates; no events published', flush=True)
