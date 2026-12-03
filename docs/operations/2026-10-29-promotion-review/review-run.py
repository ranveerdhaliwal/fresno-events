"""Read-only review of this run; never publishes or changes a candidate."""
from pathlib import Path
from zoneinfo import ZoneInfo
import json, datetime, collections, csv, difflib, re

OUT = Path(__file__).parent
load = lambda name: json.loads((OUT / name).read_text())
before = {r['id']: r for r in load('before-event_candidates.json')}
rows = load('final-event_candidates.json')
published = {r['id']: r for r in load('final-events.json')}
old_events = {r['id']: r for r in load('before-events.json')}
now = datetime.datetime.now(datetime.timezone.utc)
pacific = ZoneInfo('America/Los_Angeles')
parse = lambda text: datetime.datetime.fromisoformat(text.replace('Z', '+00:00'))
active = ['pending_review', 'needs_changes', 'awaiting_enrichment']
new = [r for r in rows if r['id'] not in before]
changed = [r for r in rows if r['id'] in before and r['status'] in active and (r['status'] != before[r['id']]['status'] or r['normalized_event'] != before[r['id']]['normalized_event'])]
by_date = collections.defaultdict(list)
for event in published.values():
    if event['status'] == 'scheduled': by_date[parse(event['start_ts']).astimezone(pacific).date()].append(event)

records = []
losses = []
for row in new + changed:
    event = row['normalized_event']
    start = parse(event['startTs'])
    local = start.astimezone(pacific)
    reasons = []
    if row['status'] == 'rejected': decision = 'rejected'
    elif row['status'] == 'duplicate': decision = 'duplicate'
    else:
        if start < now: reasons.append('Start already passed; verify remaining duration')
        if row['canonical_candidate_id']: reasons.append('Linked source: review the primary candidate')
        if 'visalia rawhide' in row['title'].lower(): reasons.append('66-game Visalia schedule: confirm regional coverage before bulk publication')
        if (event.get('venueCity') or '').lower() in ['moraga', 'moraga, ca', 'spokane', 'tarzana', 'corona']: reasons.append('Out-of-area venue')
        if event.get('timeUnknown') or event['startTs'].endswith('07:59:59.000Z'): reasons.append('Time is an unverified placeholder')
        if local.hour < 6: reasons.append('Overnight/midnight start requires source confirmation')
        end = event.get('endTs')
        if end and parse(end) <= start: reasons.append('End precedes start')
        if end and parse(end) - start > datetime.timedelta(days=1): reasons.append('Multi-day duration needs verification and separate daily hours')
        if not (event.get('ticketUrl') or event.get('externalUrl')): reasons.append('Missing public event/ticket URL')
        if not event.get('venueAddress') or event.get('venueName', '').lower() in ['clovis', 'fresno', 'restaurant of the night']: reasons.append('Specific physical venue/address not confirmed')
        if (event.get('priceMin') or 0) >= 150: reasons.append('High minimum price; verify admission versus table/package tier')
        if event.get('priceMin') == 0 and event.get('priceMax') not in [None, 0]: reasons.append('Mixed free/paid price tiers')
        if event.get('priceMin') == 0 and event.get('priceMax') == 0 and event.get('category') in ['music', 'comedy', 'nightlife']: reasons.append('Zero-price concert/nightlife listing; confirm genuinely free admission')
        if 'Fashion Fair Family Fridays' in row['title']: reasons.append('Recurring source copy previously referred to July/August; verify November dates')
        if 'Vibez' in event.get('venueName', ''): reasons.append('Source says morning trivia; AM/PM unresolved')
        if 'Tap & Cellar' in event.get('venueName', ''): reasons.append('Organizer seven-pm time conflicts with aggregator six-pm')
        if 'Backyard' in row['title']: reasons.append('Duplicate recurring trivia variants; confirm one time and duration')
        if local.date().isoformat() == '2026-11-26' and event.get('seriesName'): reasons.append('Confirm Thanksgiving holiday occurrence rather than assuming normal weekly hours')
        if row['title'].endswith(' at') or row['title'] == 'Bar Trivia Night': reasons.append('Complete the generic/truncated title with its verified venue')
        if 'trivia' in row['title'].lower() and event.get('category') in ['sports', 'theater']: reasons.append('Correct trivia category to community')
        for existing in by_date[local.date()]:
            if existing['id'] == row['matched_event_id']: continue
            venue = existing.get('venues') or {}
            left = re.sub(r'[^a-z0-9]', '', (event.get('venueAddress') or '').lower())
            right = re.sub(r'[^a-z0-9]', '', (venue.get('address') or '').lower())
            same_venue = (left and left == right) or event.get('venueName', '').lower() == venue.get('name', '').lower()
            if same_venue and abs((parse(existing['start_ts']) - start).total_seconds()) <= 3600 and difflib.SequenceMatcher(None, row['title'].lower(), existing['title'].lower()).ratio() > .65:
                reasons.append('Potential already-published performance: ' + existing['id'])
        if row['matched_event_id'] in published:
            existing = published[row['matched_event_id']]
            field_map = {'ticketUrl': 'ticket_url', 'descriptionText': 'description_text', 'endTs': 'end_ts', 'priceMin': 'price_min', 'priceMax': 'price_max', 'seriesId': 'series_id', 'seriesName': 'series_name'}
            missing = [name for name, column in field_map.items() if event.get(name) in [None, ''] and existing.get(column) not in [None, '']]
            if missing:
                reasons.append('Update would erase existing ' + ', '.join(missing))
                losses.append({'id': row['id'], 'title': row['title'], 'matched_event_id': existing['id'], 'missing_fields': missing})
        decision = 'hold_or_correct' if reasons else ('update_ready_for_review' if row['status'] == 'needs_changes' else 'approval_ready_for_review')
    records.append({'id': row['id'], 'new_this_run': row['id'] not in before, 'status': row['status'], 'decision': decision, 'source': row['source'], 'title': row['title'], 'local_start': local.isoformat(), 'venue': event.get('venueName'), 'city': event.get('venueCity'), 'address': event.get('venueAddress'), 'price_min': event.get('priceMin'), 'price_max': event.get('priceMax'), 'matched_event_id': row['matched_event_id'], 'canonical_candidate_id': row['canonical_candidate_id'], 'external_url': event.get('externalUrl'), 'ticket_url': event.get('ticketUrl'), 'reasons': '; '.join(reasons) or row['review_notes']})

for filename, selected in [('review-candidates.csv', records), ('new-candidates.csv', [r for r in records if r['new_this_run']]), ('changed-active-candidates.csv', [r for r in records if not r['new_this_run']])]:
    with (OUT / filename).open('w') as file:
        writer = csv.DictWriter(file, fieldnames=list(records[0]))
        writer.writeheader(); writer.writerows(selected)
(OUT / 'update-field-loss-review.json').write_text(json.dumps(losses, indent=2) + '\n')
tracking_fields = {'last_seen_at', 'updated_at'}
tracking_changes = [key for key in old_events if old_events[key] != published[key]]
content_changes = [key for key in old_events if {k: v for k, v in old_events[key].items() if k not in tracking_fields} != {k: v for k, v in published[key].items() if k not in tracking_fields}]
assert not content_changes, content_changes
nov_start = parse('2026-11-01T07:00:00Z'); nov_end = parse('2026-12-01T08:00:00Z')
november = [r for r in published.values() if r['status'] == 'scheduled' and nov_start <= parse(r['start_ts']) < nov_end]
summary = {'new_candidates': len(new), 'new_statuses': dict(collections.Counter(r['status'] for r in new)), 'changed_active_candidates': len(changed), 'review_decisions': dict(collections.Counter(r['decision'] for r in records)), 'published_total': len(published), 'published_content_rows_changed': len(content_changes), 'published_tracking_rows_refreshed': len(tracking_changes), 'all_previous_published_ids_retained': set(old_events) <= set(published), 'november_published': len(november), 'awaiting_enrichment': sum(r['status'] == 'awaiting_enrichment' for r in rows), 'pending_detail': sum(r['detail_status'] == 'pending' and r['status'] in active for r in rows), 'visalia_new_candidates': sum('visalia rawhide' in r['title'].lower() for r in new), 'update_field_loss_candidates': len(losses)}
(OUT / 'review-summary.json').write_text(json.dumps(summary, indent=2) + '\n')
print(json.dumps(summary, indent=2))
