from pathlib import Path
import re,sys
ROOT=Path('/home/ranveer/app/fresno-events');OUT=Path(__file__).parent
secret_values=[]
for file in ['dev-target.env','workers/ingest/.dev.vars','apps/api/.dev.vars']:
 for line in (ROOT/file).read_text().splitlines():
  if '=' in line and not line.startswith('#'):
   key,value=line.split('=',1);value=value.strip().strip('"')
   if re.search('KEY|TOKEN|SECRET|PASSWORD',key) and len(value)>6:secret_values.append(value)
def sanitize(value):
 for secret in sorted(secret_values,key=len,reverse=True):value=value.replace(secret,'[REDACTED]')
 value=re.sub(r'(?i)([?&](?:api_?key|token|access_token)=)[^&\s"<>]+',r'\1[REDACTED]',value)
 return re.sub(r'eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+','[REDACTED_JWT]',value)
raw=Path('/tmp/fresno-promote-20261108/'+('recovery.log' if '--recovery' in sys.argv else 'console.log'))
content=sanitize(raw.read_text(errors='replace')) if raw.exists() else ''
(OUT/('recovery.log' if '--recovery' in sys.argv else 'pipeline.log')).write_text(content)
print('\n'.join(line[:500] for line in content.splitlines()[-int(sys.argv[1] if len(sys.argv)>1 else 22):]))
