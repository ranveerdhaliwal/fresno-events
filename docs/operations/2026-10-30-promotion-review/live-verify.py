"""Read-only cloud-dev verification of the authorized hiding and completed run."""
from pathlib import Path
import collections, concurrent.futures, datetime, hashlib, json, subprocess, urllib.parse, zoneinfo

OUT = Path(__file__).parent
PRIOR = OUT.parent / '2026-10-29-pin-duplicate-cleanup'
load = lambda path: json.loads(path.read_text())
events = {r['id']: r for r in load(OUT / 'final-events.json')}
candidates = {r['id']: r for r in load(OUT / 'final-event_candidates.json')}
before = {r['id']: r for r in load(OUT / 'hidden-events.json')}
before_candidates = {r['id']: r for r in load(OUT / 'hidden-event_candidates.json')}
parse = lambda value: datetime.datetime.fromisoformat(value.replace('Z', '+00:00'))
checks = {}

def fetch(url):
    response = subprocess.run(['curl', '-q', '-sS', '--connect-timeout', '8', '--max-time', '45', '-A', 'Mozilla/5.0', '-w', '\n%{http_code}', url], capture_output=True, text=True, check=True)
    body, code = response.stdout.rsplit('\n', 1)
    return int(code), json.loads(body)

hidden_ids = ['78638ac5-c3ef-45f6-a922-7e346bce58ff', 'defee161-3791-45d5-8435-d2c67e5074f8']
checks['two_authorized_listings_unpublished'] = all(events[i]['status'] == 'unpublished' for i in hidden_ids)
checks['all_27_prior_rejections_preserved'] = all(candidates[r['id']]['status'] == 'rejected' for r in load(PRIOR / 'rejections.json'))
checks['all_2068_published_records_retained_no_new_publications'] = set(events) == set(before) and len(events) == 2068
tracking = {'updated_at', 'last_seen_at'}
checks['published_content_and_joined_venue_pins_unchanged_after_hiding'] = all({k:v for k,v in row.items() if k not in tracking} == {k:v for k,v in events[i].items() if k not in tracking} for i,row in before.items())
checks['protected_user_source_files_unchanged'] = all(hashlib.sha256(Path(path).read_bytes()).hexdigest() == digest for path,digest in load(OUT / 'protected-source-hashes.json').items())
checks['all_six_archived_and_four_cancelled_states_preserved'] = all(events[i]['status'] == row['status'] for i,row in before.items() if row['status'] in ['superseded', 'cancelled'])
checks['no_pending_ai_or_active_detail_backfill'] = not any(r['status'] == 'awaiting_enrichment' or (r.get('detail_status') == 'pending' and r['status'] in ['pending_review','needs_changes','awaiting_enrichment']) for r in candidates.values())

def fair(row):
    event = row['normalized_event']
    return row['source'] == 'scrape:www.fresnofair.com' or event.get('venueName') in ['Big Fresno Fair','Fresno Fairgrounds','Paul Paul Theatre'] or str(event.get('seriesId','')).startswith(('series:bigfresnofair:', 'series:fresno-fairgrounds'))
checks['fair_review_states_and_series_preserved'] = all(candidates[i]['status'] == row['status'] and candidates[i]['normalized_event'].get('seriesId') == row['normalized_event'].get('seriesId') and candidates[i].get('canonical_candidate_id') == row.get('canonical_candidate_id') for i,row in before_candidates.items() if fair(row))
quality = load(OUT / 'quality-final.json')
recommendations = load(OUT / 'recommended-plan.json')['entries']
blocked = {issue['candidateId'] for issue in quality['preApproveAudit']['data']['issues']}
checks['recommendations_have_no_preapprove_blockers'] = not blocked.intersection(r['id'] for r in recommendations)

with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
    urls = [('calendar', 'https://api.whatupfresno.com/events/calendar?year=2026&month=11')]
    urls += [('hidden_' + i, 'https://api.whatupfresno.com/events/' + events[i]['slug']) for i in hidden_ids]
    urls += [('health_' + name, url) for name,url in [('api','https://api.whatupfresno.com/health'),('ingest','https://fresno-events-ingest-dev.mythlegendx.workers.dev/health')]]
    replies = dict(zip([name for name,_ in urls], pool.map(fetch, [url for _,url in urls])))

for i in hidden_ids:
    code, body = replies['hidden_' + i]
    checks['hidden_link_returns_404_' + i] = code == 404 and body.get('ok') is False
for name in ['api','ingest']:
    code, body = replies['health_' + name]
    checks[name + '_cloud_dev_healthy'] = code == 200 and body.get('ok') is True and body['data']['environment'] == 'dev'
code, calendar = replies['calendar']
assert code == 200 and calendar['ok']
(OUT / 'live-calendar-final.json').write_text(json.dumps(calendar,indent=2) + '\n')
days = calendar['data']['days']
pac = zoneinfo.ZoneInfo('America/Los_Angeles')
expected = collections.Counter(parse(e['start_ts']).astimezone(pac).date().isoformat() for e in events.values() if e['status'] == 'scheduled')
checks['42_unique_calendar_dates'] = len(days) == len({d['isoDate'] for d in days}) == 42
checks['all_november_daily_totals_match_database'] = all(d['total'] == expected[d['isoDate']] for d in days if d['isoDate'].startswith('2026-11-'))
checks['outside_month_grid_cells_empty_as_designed'] = all(d['total'] == 0 for d in days if not d['isoDate'].startswith('2026-11-'))
checks['hidden_two_not_in_calendar_previews'] = not any(i in json.dumps(calendar) for i in hidden_ids)
november = sum(d['total'] for d in days if d['isoDate'].startswith('2026-11-'))
checks['november_has_261_events_after_hiding_two'] = november == 261
checks['five_reviewed_doors_show_pairs_unchanged'] = all(events[r['canonical_id']]['doors_ts'] == before[r['canonical_id']]['doors_ts'] and events[r['canonical_id']]['start_ts'] == before[r['canonical_id']]['start_ts'] for r in load(PRIOR / 'duplicate-plan.json') if not r['cancelled'])
result = {'checked_at': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'checks': checks, 'all_passed': all(checks.values()), 'november_events': november, 'event_statuses': dict(collections.Counter(e['status'] for e in events.values())), 'candidate_statuses': dict(collections.Counter(r['status'] for r in candidates.values())), 'fair_candidates_preserved': sum(fair(r) for r in before_candidates.values())}
(OUT / 'live-verification.json').write_text(json.dumps(result,indent=2) + '\n')
print(json.dumps(result,indent=2))
assert result['all_passed']
