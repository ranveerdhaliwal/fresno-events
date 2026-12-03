"""Apply only the exact decision groups the user authorized after REVIEW.md."""
from pathlib import Path
import json
import urllib.request
from datetime import datetime, timezone

root = Path('/home/ranveer/app/fresno-events')
out = Path(__file__).parent
env = {}
for line in (root / 'apps/api/.dev.vars').read_text().splitlines():
    if '=' in line and not line.startswith('#'):
        key, value = line.split('=', 1)
        env[key] = value.strip().strip('"')
assert env['SUPABASE_URL'] == 'https://mrfkpvbvgzbtcutulfnc.supabase.co'
decisions = json.loads((out / 'authorized-decisions.json').read_text())
before = {r['id']: r for r in json.loads((out / 'before-fixes-event_candidates.json').read_text())}
held = set(decisions['groups']['hold'] + decisions['groups']['review_fair_batch'])
journal = out / 'authorized-actions.jsonl'

for group, status, endpoint in [
    ('recommend_reject', 'pending_review', 'bulk-reject'),
    ('proposed_update', 'needs_changes', 'bulk-approve-changes'),
    ('proposed_approve', 'pending_review', 'bulk-approve'),
]:
    ids = decisions['groups'][group]
    assert not held.intersection(ids)
    assert all(before[i]['status'] == status and not before[i]['canonical_candidate_id'] for i in ids)
    eligible = []
    for candidate_id in ids:
        event = before[candidate_id]['normalized_event']
        end = datetime.fromisoformat((event.get('endTs') or event['startTs']).replace('Z', '+00:00'))
        if group != 'recommend_reject' and end <= datetime.now(timezone.utc):
            record = {'group': group, 'id': candidate_id, 'skipped': 'event elapsed since review'}
            with journal.open('a') as stream:
                stream.write(json.dumps(record) + '\n')
            print(record, flush=True)
        else:
            eligible.append(candidate_id)
    for offset in range(0, len(eligible), 15):
        batch = eligible[offset:offset + 15]
        body = {'ids': batch, 'reviewedBy': 'codex-user-authorized-2026-10-10',
                'notes': 'User approved the exact proposed decision group in the promotion review; Fair and other holds excluded.'}
        request = urllib.request.Request('http://127.0.0.1:8790/review/candidates/' + endpoint,
            data=json.dumps(body).encode(), method='POST',
            headers={'Content-Type': 'application/json', 'x-admin-token': env['ADMIN_REVIEW_TOKEN']})
        result = json.load(urllib.request.urlopen(request, timeout=600))
        record = {'at': datetime.now(timezone.utc).isoformat(), 'group': group, 'ids': batch, 'response': result}
        with journal.open('a') as stream:
            stream.write(json.dumps(record) + '\n')
        print(group, offset, json.dumps(result)[:1800], flush=True)
        assert result.get('ok'), 'Stop on API failure; inspect journal before resuming.'
