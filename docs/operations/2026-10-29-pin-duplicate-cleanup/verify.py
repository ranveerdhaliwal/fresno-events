from pathlib import Path
import json,datetime,zoneinfo,collections,subprocess,hashlib
OUT=Path(__file__).parent
beforec={r['id']:r for r in json.loads((OUT/'before-event_candidates.json').read_text())};afterc={r['id']:r for r in json.loads((OUT/'after-event_candidates.json').read_text())};before={r['id']:r for r in json.loads((OUT/'before-events.json').read_text())};after={r['id']:r for r in json.loads((OUT/'after-events.json').read_text())};held=json.loads((OUT/'rejections.json').read_text());merges=json.loads((OUT/'duplicate-plan.json').read_text());pins=json.loads((OUT/'pin-plan.json').read_text());checks={}
checks['all_27_exact_held_rows_rejected']=len(held)==27 and all(afterc[e['id']]['status']=='rejected' for e in held)
checks['all_event_records_retained']=set(before)==set(after)
checks['six_old_records_superseded']=sum(e['status']=='superseded' for e in after.values())==6
checks['five_active_show_door_pairs']=sum(not x['cancelled'] for x in merges)==5 and all(datetime.datetime.fromisoformat(after[x['canonical_id']]['doors_ts'].replace('Z','+00:00'))==datetime.datetime.fromisoformat(x['canonical_patch']['doors_ts'].replace('Z','+00:00')) and after[x['canonical_id']]['start_ts']==before[x['canonical_id']]['start_ts'] for x in merges)
checks['official_deap_vally_cancellation_applied']=all(after[x['canonical_id']]['status']=='cancelled' for x in merges if x['cancelled'])
checks['four_old_map_records_have_verified_pins']=sum(len(e['event_ids']) for e in pins)==4 and all(abs(after[i]['venues']['lat']-e['lat'])<1e-6 and abs(after[i]['venues']['lng']-e['lng'])<1e-6 for e in pins for i in e['event_ids'])
checks['fair_candidates_unchanged']=all(r==afterc[i] for i,r in beforec.items() if r['source']=='scrape:www.fresnofair.com' or r['normalized_event'].get('venueName') in ['Big Fresno Fair','Fresno Fairgrounds'])
checks['protected_user_source_files_unchanged']=all(hashlib.sha256(Path(f).read_bytes()).hexdigest()==h for f,h in json.loads((OUT/'protected-source-hashes.json').read_text()).items())
checks['two_unpublish_requests_not_applied']=all(after[i]['status']=='scheduled' for i in ['78638ac5-c3ef-45f6-a922-7e346bce58ff','defee161-3791-45d5-8435-d2c67e5074f8'])
def get(url):
 r=subprocess.run(['curl','-fsS','--connect-timeout','8','--max-time','40','-A','Mozilla/5.0',url],capture_output=True,text=True);assert r.returncode==0,(url,r.stderr);return json.loads(r.stdout)
for x in merges:
 if x['cancelled']:continue
 old=after[x['archive_id']];r=get('https://api.whatupfresno.com/events/'+old['slug']);checks['old_url_'+x['archive_id']]=r['ok'] and r['data']['event']['id']==x['canonical_id'] and r['data']['event']['doorsTs']==after[x['canonical_id']]['doors_ts']
for e in pins:
 for i in e['event_ids']:
  r=get('https://api.whatupfresno.com/events/'+after[i]['slug']);checks['live_pin_'+i]=r['ok'] and abs(r['data']['venue']['lat']-e['lat'])<1e-6
for name,url in [('api','https://api.whatupfresno.com/health'),('ingest','https://fresno-events-ingest-dev.mythlegendx.workers.dev/health')]:
 r=get(url);checks[name+'_dev_health']=r['ok'] and r['data']['environment']=='dev'
r=get('https://api.whatupfresno.com/events/calendar?year=2026&month=11');pac=zoneinfo.ZoneInfo('America/Los_Angeles');count=collections.Counter(datetime.datetime.fromisoformat(e['start_ts'].replace('Z','+00:00')).astimezone(pac).date().isoformat() for e in after.values() if e['status']=='scheduled');checks['all_november_daily_totals_match']=all(d['total']==count[d['isoDate']] for d in r['data']['days'] if d['isoDate'].startswith('2026-11-'));total=sum(d['total'] for d in r['data']['days'] if d['isoDate'].startswith('2026-11-'))
(OUT/'live-calendar.json').write_text(json.dumps(r,indent=2)+'\n');report={'checks':checks,'all_passed':all(checks.values()),'november_events':total,'before_november_events':267,'scheduled_events':sum(e['status']=='scheduled' for e in after.values()),'retained_event_records':len(after),'unpublish_approval_pending':True};(OUT/'verification.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2));assert report['all_passed']
