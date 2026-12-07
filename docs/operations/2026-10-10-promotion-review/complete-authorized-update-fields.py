"""Complete fields omitted by the old approval implementation, for the authorized 22 only."""
from pathlib import Path
import json, urllib.request, urllib.parse
from datetime import datetime, timezone

root = Path('/home/ranveer/app/fresno-events')
out = Path(__file__).parent
env = {}
for line in (root / 'apps/api/.dev.vars').read_text().splitlines():
    if '=' in line and not line.startswith('#'):
        key, value = line.split('=', 1)
        env[key] = value.strip().strip('"')
assert env['SUPABASE_URL'] == 'https://mrfkpvbvgzbtcutulfnc.supabase.co'
headers = {'apikey': env['SUPABASE_SERVICE_ROLE_KEY'], 'Authorization': 'Bearer ' + env['SUPABASE_SERVICE_ROLE_KEY'],
           'Content-Type': 'application/json', 'Prefer': 'return=representation'}
def request(table, params, body=None):
    url = env['SUPABASE_URL'] + '/rest/v1/' + table + '?' + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers=headers, method='GET' if body is None else 'PATCH',
        data=None if body is None else json.dumps(body).encode())
    return json.load(urllib.request.urlopen(req, timeout=60))

before = {r['id']: r for r in json.loads((out / 'before-fixes-event_candidates.json').read_text())}
ids = json.loads((out / 'authorized-decisions.json').read_text())['groups']['proposed_update']
for candidate_id in ids:
    candidate = request('event_candidates', {'id': 'eq.' + candidate_id, 'select': '*'})[0]
    assert candidate['status'] == 'approved' and candidate['matched_event_id'] == before[candidate_id]['matched_event_id']
    n = candidate['normalized_event']
    assert n == before[candidate_id]['normalized_event'], 'Candidate changed since authorization; stop'
    seen, tags = set(), []
    for tag in n.get('tags') or []:
        value = tag.strip()
        if value and value.lower() != 'api' and value.lower() not in seen:
            tags.append(value)
            seen.add(value.lower())
    fields = {'timezone': n.get('timezone') or 'America/Los_Angeles', 'category': n.get('category') or 'community',
        'subcategories': n.get('subcategories') or [], 'tags': tags, 'price_min': n.get('priceMin'),
        'price_max': n.get('priceMax'), 'currency': n.get('currency') or 'USD',
        'is_free': True if n.get('isFree') is True or (n.get('priceMin') == 0 and n.get('priceMax') == 0) else None,
        'series_id': n.get('seriesId'), 'series_name': n.get('seriesName')}
    event_id = candidate['matched_event_id']
    published = request('events', {'id': 'eq.' + event_id, 'select': '*'})[0]
    assert published['status'] == 'scheduled'
    changes = {key: value for key, value in fields.items() if published.get(key) != value}
    if changes:
        result = request('events', {'id': 'eq.' + event_id, 'status': 'eq.scheduled'},
            {**changes, 'updated_at': datetime.now(timezone.utc).isoformat()})
        assert len(result) == 1 and all(result[0].get(key) == value for key, value in changes.items())
    with (out / 'authorized-update-field-completion.jsonl').open('a') as stream:
        stream.write(json.dumps({'candidate_id': candidate_id, 'event_id': event_id,
            'before': {key: published.get(key) for key in changes}, 'applied': changes}) + '\n')
    print(candidate_id, n['title'], list(changes), flush=True)
print('Verified all 22 authorized published updates', flush=True)
