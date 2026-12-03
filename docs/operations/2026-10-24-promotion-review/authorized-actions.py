"""Journaled, explicit-ID execution of the user's October 24 decisions.

Targets cloud-dev only; never approve an entire queue or replay successful actions.
Credentials stay in memory. Every mutation records its intent before the request.
"""
from pathlib import Path
import datetime, json, sys, urllib.request, urllib.parse, subprocess

ROOT = Path('/home/ranveer/app/fresno-events')
OUT = Path(__file__).parent
ENV = {}
for line in (ROOT / 'apps/api/.dev.vars').read_text().splitlines():
    if '=' in line and not line.startswith('#'):
        key, value = line.split('=', 1)
        ENV[key] = value.strip().strip('"')
assert ENV['SUPABASE_URL'] == 'https://mrfkpvbvgzbtcutulfnc.supabase.co'
JOURNAL = OUT / 'authorized-action-journal.jsonl'

def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()

def record(entry):
    with JOURNAL.open('a') as stream:
        stream.write(json.dumps({'at': now(), **entry}) + '\n')

def request(url, method='GET', body=None, database=False):
    headers = {'Content-Type': 'application/json', 'User-Agent': 'fresno-review-operations/1.0' if database else 'Mozilla/5.0'}
    if database:
        headers.update({'apikey': ENV['SUPABASE_SERVICE_ROLE_KEY'], 'Authorization': 'Bearer ' + ENV['SUPABASE_SERVICE_ROLE_KEY'], 'Prefer': 'return=representation'})
    else:
        headers['x-admin-token'] = ENV['ADMIN_REVIEW_TOKEN']
    if database or url.startswith('https://api.whatupfresno.com/'):
        # curl handles this WSL connection reliably when Python's TLS handshake
        # intermittently stalls. Supply credentials through stdin, never argv.
        config = ['url = ' + json.dumps(url), 'request = ' + json.dumps(method)]
        config += ['header = ' + json.dumps(k + ': ' + v) for k, v in headers.items()]
        if body is not None: config.append('data = ' + json.dumps(json.dumps(body)))
        for attempt in range(3):
            response = subprocess.run(['curl', '-q', '--config', '-', '--silent', '--show-error', '--fail-with-body', '--connect-timeout', '5', '--max-time', '120'], input='\n'.join(config) + '\n', capture_output=True, text=True)
            # A failed TLS handshake sent no HTTP mutation. Read timeouts after
            # sending a mutation are deliberately not retried here.
            handshake_failure = response.returncode == 35 or (response.returncode == 28 and 'SSL connection timeout' in response.stderr)
            if not handshake_failure and not (method == 'GET' and response.returncode == 28): break
        if response.returncode:
            raise RuntimeError(f'Database request failed ({response.returncode}): {response.stderr[:200]} {response.stdout[:1000]}')
        return json.loads(response.stdout)
    req = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=30 if database else 300) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        raise RuntimeError(f'HTTP {error.code}: {error.read().decode()[:1600]}') from None

def db(table, query, method='GET', body=None):
    return request(ENV['SUPABASE_URL'] + '/rest/v1/' + table + '?' + urllib.parse.urlencode(query), method, body, True)

def get(table, ident):
    for attempt in range(3):
        try:
            rows = db(table, {'id': 'eq.' + ident, 'select': '*'})
            break
        except (urllib.error.URLError, TimeoutError):
            if attempt == 2: raise
    assert len(rows) == 1, (table, ident, len(rows))
    return rows[0]

def guarded_patch(table, row, patch, label):
    record({'state': 'intent', 'action': label, 'table': table, 'id': row['id'], 'before': {key: row.get(key) for key in patch}, 'patch': patch, 'guard_updated_at': row['updated_at']})
    rows = db(table, {'id': 'eq.' + row['id'], 'updated_at': 'eq.' + row['updated_at']}, 'PATCH', {**patch, 'updated_at': now()})
    assert len(rows) == 1, f'Concurrent change or missing row: {row["id"]}'
    record({'state': 'applied', 'action': label, 'id': row['id'], 'patch': patch})
    return rows[0]

def api(path, body, label):
    record({'state': 'intent', 'action': label, 'path': path, 'body': body})
    result = request('https://api.whatupfresno.com/review' + path, 'POST', body)
    record({'state': 'applied', 'action': label, 'path': path, 'result': result})
    return result

def fingerprints(normalized):
    result = subprocess.run(['node', str(OUT / 'approved-fingerprints.mjs')], input=json.dumps(normalized), text=True, capture_output=True, check=True)
    return json.loads(result.stdout)

def published_fixes():
    cancelled = get('events', 'e0ecc60e-9147-44d9-9767-b7c63c40ef46')
    if cancelled['status'] != 'cancelled':
        assert cancelled['status'] == 'scheduled'
        guarded_patch('events', cancelled, {'status': 'cancelled', 'last_verified_at': now()}, 'official-venue-cancellation')
    event = get('events', '1586442f-a201-4444-bef9-4a4d604e05fa')
    start = '2026-10-25T03:00:00.000Z'
    doors = '2026-10-25T02:00:00.000Z'
    assert event['status'] == 'scheduled'
    assert event['start_ts'] in ['2026-10-25T02:00:00+00:00', '2026-10-25T03:00:00+00:00', start]
    linked = db('event_candidates', {'matched_event_id': 'eq.' + event['id'], 'select': '*'})
    for row in linked:
        normalized = {**row['normalized_event'], 'startTs': start, 'doorsTs': doors}
        fp = fingerprints(normalized)
        guarded_patch('event_candidates', row, {'normalized_event': normalized, 'start_ts': start, 'occurrence_key': fp['occurrenceKey'], 'review_notes': 'Official Tower details: 7pm doors, 8pm show on October 24. User-authorized correction.', 'reviewed_by': 'codex-user-authorized-2026-10-24'}, 'titus-candidate-show-time')
    key = fingerprints({**linked[0]['normalized_event'], 'startTs': start})['occurrenceKey']
    guarded_patch('events', event, {'start_ts': start, 'doors_ts': doors, 'occurrence_key': key, 'last_verified_at': now()}, 'titus-published-show-time')
    print('Published cancellation and Titus show/doors times applied.', flush=True)

def execute_plan(filename):
    assert Path(filename).name == filename
    plan = json.loads((OUT / filename).read_text())
    for index, entry in enumerate(plan['entries']):
        if entry['action'] == 'hold':
            record({'state': 'held', 'action': entry['group'], 'id': entry['id'], 'reason': entry['notes']})
            continue
        row = get('event_candidates', entry['id'])
        if row['status'] in ['approved', 'duplicate']:
            record({'state': 'already-done', 'action': entry['group'], 'id': row['id'], 'status': row['status']})
            continue
        staged = row['normalized_event'] == entry.get('event') and row['review_notes'] == entry['notes']
        assert row['status'] == entry['expected_status'] or (staged and row['status'] == 'needs_changes'), (row['id'], row['status'], entry['expected_status'])
        assert not row['canonical_candidate_id'], f'Already linked to another candidate: {row["id"]}'
        canonical = get('event_candidates', entry['canonical_candidate_id']) if entry.get('canonical_candidate_id') else None
        if canonical: assert canonical['status'] == 'approved' and canonical['matched_event_id']
        matched = entry.get('matched_event_id') or (canonical['matched_event_id'] if canonical else None) or row['matched_event_id']
        published = get('events', matched) if matched else None
        if entry['action'] == 'duplicate':
            assert published
            primaries = db('event_candidates', {'matched_event_id': 'eq.' + matched, 'status': 'eq.approved', 'select': 'id', 'limit': '1'})
            patch = {'status': 'duplicate', 'matched_event_id': matched, 'review_notes': entry['notes'], 'reviewed_at': now(), 'reviewed_by': 'codex-user-authorized-2026-10-24'}
            if published.get('occurrence_id'): patch['occurrence_id'] = published['occurrence_id']
            if canonical: patch['canonical_candidate_id'] = canonical['id']
            elif primaries: patch['canonical_candidate_id'] = primaries[0]['id']
            guarded_patch('event_candidates', row, patch, entry['group'] + '-link-duplicate')
            continue
        normalized = entry['event']
        end = normalized.get('endTs') or normalized['startTs']
        assert datetime.datetime.fromisoformat(end.replace('Z', '+00:00')) > datetime.datetime.now(datetime.timezone.utc), f'Expired: {row["id"]}'
        if normalized.get('endTs'):
            assert datetime.datetime.fromisoformat(normalized['endTs'].replace('Z', '+00:00')) > datetime.datetime.fromisoformat(normalized['startTs'].replace('Z', '+00:00'))
        fp = fingerprints(normalized)
        patch = {'normalized_event': normalized, 'title': normalized['title'], 'start_ts': normalized['startTs'], 'venue_name': normalized['venueName'], 'occurrence_key': fp['occurrenceKey'], 'url_key': fp.get('urlKey'), 'review_notes': entry['notes']}
        if matched:
            assert published['status'] == 'scheduled'
            patch.update(status='needs_changes', matched_event_id=matched)
            if published.get('occurrence_id'): patch['occurrence_id'] = published['occurrence_id']
        row = guarded_patch('event_candidates', row, patch, entry['group'] + '-review-correction')
        action = 'approve-changes' if matched else 'approve'
        result = api(f'/candidates/{row["id"]}/{action}', {'event': normalized, 'notes': entry['notes'], 'reviewedBy': 'codex-user-authorized-2026-10-24'}, entry['group'] + '-publish')
        assert result['ok'], result
        event_id = result['data']['event']['id']
        if matched: assert event_id == matched, 'Update unexpectedly created another event'
        fresh = get('events', event_id)
        extra = {'occurrence_key': fp['occurrenceKey']}
        if normalized.get('doorsTs'): extra['doors_ts'] = normalized['doorsTs']
        guarded_patch('events', fresh, extra, entry['group'] + '-published-metadata')
        print(entry['group'], index + 1, '/', len(plan['entries']), row['id'], event_id, flush=True)

def execute_exact():
    plan = json.loads((OUT / 'review-decisions.json').read_text())
    baseline = {r['id']: r for r in json.loads((OUT / 'authorized-before-event_candidates.json').read_text())}
    completed = {entry.get('path') for entry in (json.loads(line) for line in JOURNAL.read_text().splitlines()) if entry.get('state') == 'applied' and entry.get('action') in ['proposed_approve', 'proposed_update', 'proposed_reject']}
    for group, expected, action in [('proposed_approve', 'pending_review', 'approve'), ('proposed_update', 'needs_changes', 'approve-changes'), ('proposed_reject', None, 'reject')]:
        totals = {'applied': 0, 'already_done': 0}
        for ident in plan['groups'][group]:
            if f'/candidates/{ident}/{action}' in completed:
                totals['already_done'] += 1
                continue
            row = get('event_candidates', ident)
            target = 'rejected' if action == 'reject' else 'approved'
            if row['status'] == target:
                totals['already_done'] += 1
                continue
            assert row == baseline[ident], f'Candidate changed since reviewed snapshot: {ident}'
            assert row['status'] == expected if expected else row['status'] in ['pending_review', 'needs_changes']
            if action != 'reject':
                end = row['normalized_event'].get('endTs') or row['normalized_event']['startTs']
                assert datetime.datetime.fromisoformat(end.replace('Z', '+00:00')) > datetime.datetime.now(datetime.timezone.utc), f'Expired since review: {ident}'
            result = api(f'/candidates/{ident}/{action}', {'reviewedBy': 'codex-user-authorized-2026-10-24', 'notes': 'User authorized the exact reviewed October 24 batch. Detailed reasons in review-decisions.json and action CSVs.'}, group)
            assert result.get('ok', True) is not False, result
            totals['applied'] += 1
            if totals['applied'] % 10 == 0:
                print(group, totals, flush=True)
        print(group, totals, flush=True)

if __name__ == '__main__':
    if sys.argv[1] == 'exact': execute_exact()
    elif sys.argv[1] == 'published': published_fixes()
    elif sys.argv[1] == 'plan': execute_plan(sys.argv[2])
    else: raise ValueError('Unknown explicit action phase')
