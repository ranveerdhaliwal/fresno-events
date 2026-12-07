from pathlib import Path
import json,sys,urllib.request
root=Path('/home/ranveer/app/fresno-events');out=root/'docs/operations/2026-10-29-promotion-review';v={}
for line in (root/'workers/ingest/.dev.vars').read_text().splitlines():
 if '=' in line and not line.startswith('#'):
  k,x=line.split('=',1);v[k]=x.strip().strip('"')
assert v['SUPABASE_URL']=='https://mrfkpvbvgzbtcutulfnc.supabase.co'
path=sys.argv[1];method=sys.argv[2] if len(sys.argv)>2 else 'GET';name=sys.argv[3] if len(sys.argv)>3 else 'api-result.json'
req=urllib.request.Request('http://127.0.0.1:8788'+path,headers={'x-admin-token':v['ADMIN_REVIEW_TOKEN']},method=method)
res=json.load(urllib.request.urlopen(req,timeout=300));(out/name).write_text(json.dumps(res,indent=2)+'\n')
print(json.dumps(res)[:6000])
