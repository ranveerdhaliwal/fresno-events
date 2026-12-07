from pathlib import Path
import json,subprocess,re,datetime,zoneinfo,collections,importlib.util,concurrent.futures,urllib.parse,hashlib
OUT=Path(__file__).parent
s=importlib.util.spec_from_file_location('ops',OUT/'review-actions.py');o=importlib.util.module_from_spec(s);s.loader.exec_module(o)
def fetch(url):
 r=subprocess.run(['curl','-fsS','--connect-timeout','8','--max-time','45','-A','Mozilla/5.0',url],capture_output=True);assert r.returncode==0,(url,r.stderr.decode()[:120]);return r.stdout
checks={};events=json.loads((OUT/'final-events.json').read_text());pac=zoneinfo.ZoneInfo('America/Los_Angeles');expected=collections.Counter(datetime.datetime.fromisoformat(e['start_ts'].replace('Z','+00:00')).astimezone(pac).date().isoformat() for e in events if e['status']=='scheduled')
cal=json.loads(fetch('https://api.whatupfresno.com/events/calendar?year=2026&month=11'));assert cal['ok'];(OUT/'live-calendar-final.json').write_text(json.dumps(cal,indent=2)+'\n');days=cal['data']['days'];checks['all_november_daily_totals_match_database']=all(d['total']==expected[d['isoDate']] for d in days if d['isoDate'].startswith('2026-11-'));checks['42_unique_calendar_dates']=len(days)==len({d['isoDate'] for d in days})==42
nov=sum(d['total'] for d in days if d['isoDate'].startswith('2026-11-'))
for series in ['series:milb-visalia:2027','series:milb-grizzlies:2027']:
 items=[];cursor=None
 for _ in range(4):
  query={'series_id':series,'limit':'50'}
  if cursor:query['cursor']=cursor
  r=json.loads(fetch('https://api.whatupfresno.com/events?'+urllib.parse.urlencode(query)));assert r['ok'];data=r['data'];items+=data['items'];cursor=data.get('nextCursor')
  if not cursor:break
 checks[series+'_66_unique_games']=len(items)==len({i['event']['id'] for i in items})==66
checks['web_live_build_matches_tested']=fetch('https://whatupfresno.com/calendar?year=2026&month=11')==Path('apps/web/dist/index.html').read_bytes()
cssfile=next(Path('apps/web/dist/assets').glob('*.css'));livecss=fetch('https://whatupfresno.com/assets/'+cssfile.name);checks['responsive_styles_live']=livecss==cssfile.read_bytes() and all(text in livecss.decode() for text in ['44px','15px','-webkit-line-clamp:2'])
for name,url in [('api','https://api.whatupfresno.com/health'),('ingest','https://fresno-events-ingest-dev.mythlegendx.workers.dev/health')]:
 r=json.loads(fetch(url));checks[name+'_dev_healthy']=r.get('ok') is True and r['data']['environment']=='dev'
def preview(name):
 try:r=o.request('https://api.whatupfresno.com/review/ops/'+name+'?dry_run=true','POST');(OUT/(name+'-final-preview.json')).write_text(json.dumps(r,indent=2)+'\n');return name,r
 except Exception as ex:
  result={'ok':False,'error':str(ex),'note':'No mutation requested; full local relink preview is saved separately.'};(OUT/(name+'-final-preview.json')).write_text(json.dumps(result,indent=2)+'\n');return name,result
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
 for name,r in pool.map(preview,['occurrence-relink','published-orphan-cleanup']):print(name,r.get('data',{}).get('summary',r.get('error')),flush=True)
r={'checked_at':o.now(),'checks':checks,'november_event_count':nov,'previous_november_event_count':246,'all_passed':all(checks.values()),'ui_browser_limit':'WSL Node browser runtime unavailable; actual served assets, CSS rules, component tests and API counts verified.'};(OUT/'live-verification.json').write_text(json.dumps(r,indent=2)+'\n');print(json.dumps(r,indent=2));assert r['all_passed']
