"""Verify the public calendar and earlier review decisions after this ingest."""

from collections import Counter
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo
import json
import subprocess


OUT = Path(__file__).parent
PRIOR = OUT.parent / '2026-10-30-approved-publication'
OLDER = OUT.parent / '2026-10-29-pin-duplicate-cleanup'


def load(path):
    return json.loads(path.read_text())


def by_id(path):
    return {row['id']: row for row in load(path)}


def instant(value):
    return datetime.fromisoformat(value.replace('Z', '+00:00'))


def public_api(path):
    reply = subprocess.run(
        ['curl', '-q', '-sS', '--connect-timeout', '8', '--max-time', '30',
         '-w', '\n%{http_code}', 'https://api.whatupfresno.com' + path],
        capture_output=True, text=True, check=True,
    )
    body, status = reply.stdout.rsplit('\n', 1)
    return int(status), json.loads(body)


before_events = by_id(OUT / 'before-events.json')
events = by_id(OUT / 'final-events.json')
before_candidates = by_id(OUT / 'before-event_candidates.json')
candidates = by_id(OUT / 'final-event_candidates.json')
prior_batch = load(PRIOR / 'applied-results.json')
prior_rejections = load(OLDER / 'rejections.json')
hidden = ['78638ac5-c3ef-45f6-a922-7e346bce58ff', 'defee161-3791-45d5-8435-d2c67e5074f8']
tracking = {'updated_at', 'last_seen_at'}
changed_public_content = [
    event_id for event_id in before_events.keys() & events.keys()
    if {key: value for key, value in before_events[event_id].items() if key not in tracking}
    != {key: value for key, value in events[event_id].items() if key not in tracking}
]
assert len(prior_batch) == 28 and len(prior_rejections) == 27

code, calendar = public_api('/events/calendar?year=2026&month=11')
assert code == 200 and calendar['ok']
(OUT / 'live-calendar.json').write_text(json.dumps(calendar, indent=2) + '\n')
calendar = calendar['data']
now = instant(calendar['generatedAt'])
pacific = ZoneInfo('America/Los_Angeles')
scheduled = [event for event in events.values() if event['status'] == 'scheduled']
all_days = Counter(instant(event['start_ts']).astimezone(pacific).date().isoformat() for event in scheduled)
upcoming_days = Counter(
    instant(event['start_ts']).astimezone(pacific).date().isoformat()
    for event in scheduled if instant(event['start_ts']) >= now
)
days = [day for day in calendar['days'] if day['isoDate'].startswith('2026-11-')]
daily_differences = [
    {'date': day['isoDate'], 'live': day['total'], 'database': upcoming_days[day['isoDate']]}
    for day in days if day['total'] != upcoming_days[day['isoDate']]
]


def fair(candidate):
    event = candidate['normalized_event']
    return (candidate['source'] == 'scrape:www.fresnofair.com'
            or event.get('venueName') in {'Big Fresno Fair', 'Fresno Fairgrounds', 'Paul Paul Theatre'}
            or str(event.get('seriesId', '')).startswith(('series:bigfresnofair:', 'series:fresno-fairgrounds')))


fair_state_changes = []
for candidate_id, before in before_candidates.items():
    if not fair(before):
        continue
    after = candidates[candidate_id]
    if (before['status'], before.get('canonical_candidate_id'), before['normalized_event'].get('seriesId')) != (
        after['status'], after.get('canonical_candidate_id'), after['normalized_event'].get('seriesId')
    ):
        fair_state_changes.append(candidate_id)

result = {
    'checked_at': calendar['generatedAt'],
    'scheduled_count': len(scheduled),
    'november_scheduled_all_dates': sum(value for date, value in all_days.items() if date.startswith('2026-11-')),
    'november_upcoming_api_count': sum(day['total'] for day in days),
    'november_daily_differences': daily_differences,
    'november_days_returned': len(days),
    'new_published_ids': sorted(events.keys() - before_events.keys()),
    'removed_published_ids': sorted(before_events.keys() - events.keys()),
    'changed_public_content_or_joined_venue_ids': sorted(changed_public_content),
    'earlier_batch_publications_still_scheduled': sum(events[row['event_id']]['status'] == 'scheduled' for row in prior_batch),
    'earlier_batch_candidates_reopened': [row['candidate_id'] for row in prior_batch if candidates[row['candidate_id']]['status'] != 'approved'],
    'previous_rejections_reopened': [row['id'] for row in prior_rejections if candidates[row['id']]['status'] != 'rejected'],
    'hidden_statuses': {event_id: events[event_id]['status'] for event_id in hidden},
    'hidden_public_http_statuses': {event_id: public_api('/events/' + events[event_id]['slug'])[0] for event_id in hidden},
    'fair_state_or_series_changes': fair_state_changes,
}
(OUT / 'live-verification.json').write_text(json.dumps(result, indent=2) + '\n')
print(json.dumps(result, indent=2))
