from pathlib import Path
import json,concurrent.futures,subprocess,urllib.parse
OUT=Path(__file__).parent
vars={}
for line in Path('workers/ingest/.dev.vars').read_text().splitlines():
 if '=' in line and not line.startswith('#'):
  k,v=line.split('=',1);vars[k]=v.strip().strip('"')
key=vars.get('TICKETMASTER_API_KEY');assert key
pairs=json.loads((OUT.parent/'2026-10-29-approval-workflow-review/quality-final.json').read_text())['possibleDoorShowPairs'];ids=set(i for x in pairs for i in x['ids']);events=[e for e in json.loads((OUT/'before-events.json').read_text()) if e['id'] in ids and e['source']=='ticketmaster' and e['start_ts']>='2026-10-29']
def fetch(e):
 source='https://app.ticketmaster.com/discovery/v2/events/'+urllib.parse.quote(e['source_event_id'],safe='')+'.json';url=source+'?'+urllib.parse.urlencode({'apikey':key});config='url = '+json.dumps(url)+'\nsilent\nshow-error\nmax-time = 35\n';r=subprocess.run(['curl','-q','--config','-'],input=config,text=True,capture_output=True)
 try:body=json.loads(r.stdout)
 except Exception:body={'transport_error':r.returncode}
 (OUT/('ticketmaster-'+e['id']+'.json')).write_text(json.dumps({'source':source,'event_id':e['id'],'response':body},indent=2)+'\n');print(e['title'],json.dumps({'dates':body.get('dates'),'url':body.get('url'),'error':body.get('fault') or body.get('errors')}),flush=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:list(pool.map(fetch,events))
