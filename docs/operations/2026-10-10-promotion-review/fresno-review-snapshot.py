from pathlib import Path
import sys,json,urllib.request,urllib.parse,collections
root=Path('/home/ranveer/app/fresno-events'); env={}
for line in (root/'workers/ingest/.dev.vars').read_text().splitlines():
 if '=' in line and not line.startswith('#'):
  k,v=line.split('=',1); env[k]=v.strip().strip('"')
assert env['SUPABASE_URL']=='https://mrfkpvbvgzbtcutulfnc.supabase.co'
headers={'apikey':env['SUPABASE_SERVICE_ROLE_KEY'],'Authorization':'Bearer '+env['SUPABASE_SERVICE_ROLE_KEY']}
out=root/'docs/operations/2026-10-10-promotion-review'; label=sys.argv[1]
def fetch(table,query):
 rows=[]
 for offset in range(0,100000,1000):
  params={**query,'limit':'1000','offset':str(offset)}
  req=urllib.request.Request(env['SUPABASE_URL']+'/rest/v1/'+table+'?'+urllib.parse.urlencode(params),headers=headers)
  data=json.load(urllib.request.urlopen(req,timeout=60)); rows.extend(data)
  if len(data)<1000:break
 return rows
for table,query in [('event_candidates',{'select':'*','order':'id'}),('events',{'select':'*,venues(name,address,city,lat,lng)','order':'id'}),('ingest_runs',{'select':'*','order':'started_at.desc','started_at':'gte.2026-10-10T23:00:00Z'})]:
 rows=fetch(table,query); (out/(label+'-'+table+'.json')).write_text(json.dumps(rows,indent=2))
 print(table,len(rows))
 if table=='event_candidates':
  print('Statuses',dict(collections.Counter(r['status'] for r in rows)))
  print('Active sources',dict(collections.Counter((r['status'],r['source']) for r in rows if r['status'] in ['pending_review','needs_changes','awaiting_enrichment'])))
