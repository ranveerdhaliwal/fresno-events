"""Apply only the reviewed November4 batch authorized November6."""
from pathlib import Path
import datetime, importlib.util, json

OUT = Path(__file__).parent
REVIEW = OUT.parent / '2026-11-04-promotion-review'
spec = importlib.util.spec_from_file_location('review_ops', OUT.parent / '2026-10-29-approval-workflow-review' / 'review-actions.py')
ops = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ops)
ops.OUT = OUT
ops.JOURNAL = OUT / 'actions.jsonl'
load = lambda path: json.loads(path.read_text())
baseline = {r['id']:r for r in load(REVIEW / 'final-event_candidates.json')}
plan = load(REVIEW / 'recommended-plan.json')['entries']
assert len(plan) == 30 and len({e['id'] for e in plan}) == 30
assert sum(e['matched_event_id'] is None for e in plan) == 26
current = {r['id']:r for r in load(OUT / 'before-event_candidates.json')}
parse = lambda value: datetime.datetime.fromisoformat(value.replace('Z','+00:00'))

expired=[]
# Validate the entire exact-ID batch before the first mutation.
for entry in plan:
    row = current[entry['id']]
    assert row['status'] == entry['expected_status']
    assert row['normalized_event'] == baseline[row['id']]['normalized_event'], row['id']
    assert row.get('matched_event_id') == entry['matched_event_id']
    assert not row.get('canonical_candidate_id')
    if not entry['matched_event_id']:
        if parse(entry['proposed_event'].get('endTs') or entry['proposed_event']['startTs']) <= datetime.datetime.now(datetime.timezone.utc):
            expired.append(entry['id'])

(OUT / 'expired-skips.json').write_text(json.dumps(expired,indent=2) + '\n')
results = []
for index, entry in enumerate(plan):
    if entry['id'] in expired:
        print('Expired, held:', entry['proposed_event']['title'], flush=True)
        continue
    row = ops.get('event_candidates', entry['id'])
    assert row['updated_at'] == current[row['id']]['updated_at'], f'Concurrent edit: {row["id"]}'
    normalized = dict(entry['proposed_event'])
    matched = entry['matched_event_id']
    published = ops.get('events', matched) if matched else None
    if published:
        assert published['status'] == 'scheduled'
        assert parse(published['start_ts']) == parse(normalized['startTs'])
    notes = entry['notes'].replace('Recommendation only; not executed.', 'Explicitly approved by the user November6.')
    notes += ' User authorized the reviewed exact-ID batch, including proposed corrections; unresolved and Fair holds excluded.'
    fp = ops.fingerprints(normalized)
    patch = {'normalized_event': normalized, 'title': normalized['title'], 'start_ts': normalized['startTs'], 'venue_name': normalized['venueName'], 'occurrence_key': fp['occurrenceKey'], 'url_key': fp.get('urlKey'), 'review_notes': notes}
    if published and published.get('occurrence_id'):
        patch['occurrence_id'] = published['occurrence_id']
    ops.guarded_patch('event_candidates', row, patch, 'user-approved-reviewed-correction')
    action = 'approve-changes' if matched else 'approve'
    result = ops.api(f'/candidates/{row["id"]}/{action}', {'event': normalized, 'notes': notes, 'reviewedBy': 'codex-user-authorized-2026-11-06'}, 'user-approved-' + action)
    assert result['ok'], result
    event_id = result['data']['event']['id']
    if matched:
        assert event_id == matched, 'Update changed published identity'
    fresh = ops.get('events', event_id)
    extra = {'occurrence_key': fp['occurrenceKey']}
    if normalized.get('doorsTs'):
        extra['doors_ts'] = normalized['doorsTs']
    ops.guarded_patch('events', fresh, extra, 'user-approved-published-metadata')
    results.append({'candidate_id': row['id'], 'event_id': event_id, 'action': action, 'title': normalized['title'], 'completed_at': ops.now(), 'historical_metadata_update': bool(matched and parse(normalized['startTs']) < datetime.datetime.now(datetime.timezone.utc))})
    (OUT / 'applied-results.json').write_text(json.dumps(results,indent=2) + '\n')
    print(index + 1, '/', len(plan), action, normalized['title'], event_id, flush=True)


rejections = list(__import__('csv').DictReader((REVIEW / 'recommend-rejection.csv').open()))
assert len(rejections) == 3
for entry in rejections:
    row = ops.get('event_candidates',entry['id'])
    assert row['status'] == current[row['id']]['status']
    assert row['normalized_event'] == baseline[row['id']]['normalized_event']
    assert not row.get('matched_event_id')
    notes = 'User authorized November6 rejection. ' + entry['reasons']
    ops.guarded_patch('event_candidates',row,{'status':'rejected','review_notes':notes,'reviewed_at':ops.now(),'reviewed_by':'codex-user-authorized-2026-11-06'},'user-approved-rejection')
    print('Rejected:',row['title'],flush=True)
(OUT / 'execution-summary.json').write_text(json.dumps({'completed_at':ops.now(),'new_approvals':sum(x['action']=='approve' for x in results),'existing_updates':sum(x['action']=='approve-changes' for x in results),'rejections':len(rejections),'expired_new_approvals_held':expired},indent=2)+'\n')
