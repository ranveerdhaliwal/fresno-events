"""Consolidate six explicitly verified same-ticket pairs without deleting rows."""
from pathlib import Path
import json,importlib.util,datetime,urllib.parse,concurrent.futures
OUT=Path(__file__).parent
spec=importlib.util.spec_from_file_location('ops',OUT.parent/'2026-10-29-approval-workflow-review/review-actions.py');ops=importlib.util.module_from_spec(spec);spec.loader.exec_module(ops);ops.OUT=OUT;ops.JOURNAL=OUT/'actions.jsonl'
baseline={r['id']:r for r in json.loads((OUT/'before-events.json').read_text())};candidates=json.loads((OUT/'before-event_candidates.json').read_text())
pairs=[('397e4043-da66-48e9-9adc-05b7312ae22e','ba3616be-2f38-48f3-804c-4adeeefad2b7'),('16957832-247a-417b-a812-e0b614d55a10','a9dadfad-dccc-45fc-9355-231a042d1ce6'),('7986445d-ce97-4b40-a34d-9c33e23e637d','c6851d6e-16b9-42a9-9f25-c8ba5fed62d1'),('1f1472b1-1b99-46b4-bb6a-3fe96d03b01f','de0253f7-6204-4ad1-804b-953748fb2854'),('a86f569d-b417-416f-9602-458ffb6cf429','f920f81c-092a-4739-a670-620594de6210'),('0050950e-dc97-4fa0-a0eb-0b0d7dcd67fd','507aba36-4325-4da1-a477-c86776522f45')]
def instant(s):return datetime.datetime.fromisoformat(s.replace('Z','+00:00'))
def ticketid(url):return urllib.parse.urlparse(url).path.rstrip('/').split('/')[-1]
listing=json.loads((OUT/'strummers-official-listing.json').read_text());proofs={}
import re
for item in listing['upcoming']:
 urls=re.findall(r'https://www.ticketweb.com[^"<]+',item.get('body',''))
 proofs[item['fullUrl']]={ticketid(u) for u in urls}
plan=[]
for oldid,keepid in pairs:
 old=baseline[oldid];keep=baseline[keepid];raw=json.loads((OUT/('ticketmaster-'+keepid+'.json')).read_text())['response'];dates=raw['dates'];doors=dates['access']['startDateTime'];start=dates['start']['dateTime'];cancelled=dates['status']['code']=='cancelled'
 assert instant(old['start_ts'])==instant(doors) and instant(keep['start_ts'])==instant(start)
 assert ticketid(raw['url'])==ticketid(keep['ticket_url']) and instant(doors)<instant(start)
 if not cancelled:assert ticketid(raw['url']) in proofs[urllib.parse.urlparse(old['external_url']).path]
 primary=[r for r in candidates if r['source']=='ticketmaster' and r['source_event_id']==keep['source_event_id']];assert len(primary)==1
 peers=[r for r in candidates if r['matched_event_id'] in [oldid,keepid] or r['id']==primary[0]['id']]
 assert not any(r['id'] in {e['id'] for e in json.loads((OUT/'rejections.json').read_text())} for r in peers)
 normalized={**primary[0]['normalized_event'],'title':raw['name'],'startTs':start,'doorsTs':doors,'ticketUrl':raw['url'],'externalUrl':raw['url'],'venueName':keep['venues']['name']}
 fp=ops.fingerprints(normalized)
 note='Verified official Ticketmaster event '+raw['id']+' and venue TicketWeb identity. Access '+doors+'; show '+start+'. '+('Official status cancelled; remove from scheduled calendar.' if cancelled else 'One performance, separate access/show times; keep both source records and redirect superseded URL.')
 refs={**keep['source_refs'],'merged_event_id':oldid,'merged_source_url':old['external_url'],'merge_verified_source':'https://app.ticketmaster.com/discovery/v2/events/'+raw['id']+'.json'}
 keep_patch={'title':raw['name'],'start_ts':start,'doors_ts':doors,'ticket_url':raw['url'],'external_url':raw['url'],'status':'cancelled' if cancelled else 'scheduled','occurrence_key':fp['occurrenceKey'],'source_refs':refs,'last_verified_at':ops.now()}
 for field in ['description_text','description_html','hero_image_id','series_id','series_name']:
  if not keep.get(field) and old.get(field):keep_patch[field]=old[field]
 if not keep.get('end_ts') and old.get('end_ts') and instant(old['end_ts'])>instant(start):keep_patch['end_ts']=old['end_ts']
 archive_patch={'status':'superseded','source_refs':{**old['source_refs'],'canonical_event_id':keepid,'merge_reason':note}}
 patches=[]
 for peer in peers:
  n={**peer['normalized_event'],'ticketUrl':raw['url'],'doorsTs':doors}
  if peer['id']==primary[0]['id']:n=normalized
  pf=ops.fingerprints(n)
  patch={'status':'rejected' if cancelled else ('approved' if peer['id']==primary[0]['id'] else 'duplicate'),'matched_event_id':keepid,'canonical_candidate_id':None if peer['id']==primary[0]['id'] else primary[0]['id'],'occurrence_id':keep['occurrence_id'],'occurrence_key':pf['occurrenceKey'],'url_key':pf['urlKey'],'normalized_event':n,'review_notes':note,'reviewed_by':'codex-user-authorized-2026-10-29','reviewed_at':ops.now()}
  if peer['id']==primary[0]['id']:patch.update(title=n['title'],start_ts=n['startTs'],venue_name=n['venueName'])
  patches.append({'id':peer['id'],'patch':patch})
 plan.append({'archive_id':oldid,'canonical_id':keepid,'primary_candidate_id':primary[0]['id'],'cancelled':cancelled,'notes':note,'canonical_patch':keep_patch,'archive_patch':archive_patch,'candidate_patches':patches})
(OUT/'duplicate-plan.json').write_text(json.dumps(plan,indent=2)+'\n')
# The primary API must already support old-slug resolution before archiving.
assert (OUT/'api-activation.json').exists(),'Deploy reviewed alias support first'
for entry in plan:
 for ident in [entry['archive_id'],entry['canonical_id']]:
  current=ops.get('events',ident);expected={k:v for k,v in baseline[ident].items() if k!='venues'}
  assert current==expected, 'Concurrent publication change: '+ident
for entry in plan:
 canonical=ops.get('events',entry['canonical_id']);ops.guarded_patch('events',canonical,entry['canonical_patch'],'verified-show-doors-canonical')
 for item in entry['candidate_patches']:
  row=ops.get('event_candidates',item['id']);ops.guarded_patch('event_candidates',row,item['patch'],'link-verified-same-ticket-candidate')
 # Preserve curated homepage references before hiding the duplicate publication.
 slots=ops.db('homepage_slots',{'event_id':'eq.'+entry['archive_id'],'select':'*'})
 for slot in slots:
  query={'section':'eq.'+slot['section'],'position':'eq.'+str(slot['position']),'event_id':'eq.'+entry['archive_id'],'updated_at':'eq.'+slot['updated_at']}
  ops.record({'state':'intent','action':'repoint-curated-duplicate','slot':slot,'canonical_id':entry['canonical_id']})
  changed=ops.db('homepage_slots',query,'PATCH',{'event_id':entry['canonical_id'],'updated_at':ops.now(),'updated_by':'codex-verified-duplicate-cleanup'});assert len(changed)==1
  ops.record({'state':'applied','action':'repoint-curated-duplicate','canonical_id':entry['canonical_id']})
 archive=ops.get('events',entry['archive_id']);ops.guarded_patch('events',archive,entry['archive_patch'],'supersede-duplicate-preserve-identity-and-old-url')
 print('Consolidated',entry['archive_id'],'into',entry['canonical_id'],'cancelled',entry['cancelled'],flush=True)
