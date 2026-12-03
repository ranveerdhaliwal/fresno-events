from pathlib import Path
import importlib.util,json,csv,concurrent.futures,urllib.parse,collections
OUT=Path(__file__).parent
s=importlib.util.spec_from_file_location('ops', OUT.parent/'2026-10-24-promotion-review/authorized-actions.py');ops=importlib.util.module_from_spec(s);s.loader.exec_module(ops)
rows={r['id']:r for r in json.loads((OUT/'before-event_candidates.json').read_text())};ids=json.loads((OUT/'cohort-ids.json').read_text());old={r['id']:r for r in csv.DictReader((OUT.parent/'2026-10-29-promotion-review/new-candidates.csv').open())}
games={r['id']:r for r in json.loads((OUT/'visalia-comparison.json').read_text())}
# Preserve conflicts for explicit review; source-ready labels are only a starting point.
holds={
'15860dae-1e54-47f8-933f-6279835bf1c9':'Venue lists 6:30pm; Ticketmaster 7pm. Need doors/show distinction confirmed before publishing.',
'bff4a344-fce8-4ef1-815f-2007bc67ee36':'Venue lists 8:30pm; Ticketmaster 9pm. Need doors/show distinction confirmed.',
'9db4db25-48d8-4ac8-b384-f94618aab59d':'Phone number stored as venue; physical meeting venue unconfirmed.',
'5cd651e6-10da-4e7d-a35f-a07036dabb70':'River Park weekly market overlaps existing Friendsgiving Food Fight and Flamin Hot theme; review one canonical market occurrence.',
'cbf5f6d7-ef61-4d52-8deb-2be6fe2e74a4':'Duplicate of pending River Park market; same night also has competing themed listings. Hold cluster together.',
'dec30d1c-d1aa-49ef-9bfe-6be438f938e9':'Organizer confirms Flamin Hot 5–9pm Nov24 but also lists Friendsgiving same place/time. Existing Friendsgiving is published; hold theme conflict to avoid another calendar copy.',
'809180ce-6003-4ac2-afea-35f87a1786db':'Fresno State says noon Jan23; San Jose State says 1pm. Physical venue address/pin also missing.',
}
dupes={'645126ac-13fa-45de-b004-d400ff39521a':'ba3616be-2f38-48f3-804c-4adeeefad2b7','d355a926-2c37-4d8d-836f-8f6f96cac902':'fdcacbf0-4d9c-4c5d-9970-72a9a99019a6'}
corrections={'30402fdc-72cc-4e51-a21e-54d79ad41c79':{'category':'community'},'8bd38f76-ecb7-40da-8c11-cea6780eddfd':{'title':'Bar Trivia at Press Box Sports Grill (PB1)','category':'community'},'8e6c8daf-3638-4975-9111-ae17626e81a3':{'title':'Bar Trivia at Press Box Sports Grill (PB1)','category':'community'},'fbfd28f1-4e3f-45ee-832f-6851019f6bed':{'category':'community'},'4ac69dc3-4f1a-4858-b140-5bd3fc7fda3b':{'priceMin':None,'priceMax':None,'isFree':False,'priceNotes':'Price not confirmed; zero-price upstream placeholder removed.'}}
entries=[]
for ident in ids:
 r=rows[ident];e=dict(r['normalized_event']);base={'id':ident,'expected_status':'pending_review','group':'oct29-reviewed','action':'hold','notes':old[ident]['reasons']}
 if ident in dupes:base.update(action='duplicate',matched_event_id=dupes[ident],notes='Same performance already published; link to existing event without creating a second calendar entry.')
 elif ident in holds:base['notes']=holds[ident]
 elif ident in games:
  g=games[ident];assert g['time_matches'] and g['opponent_match'] and g['tbd'] is False
  e.update(venueLat=36.3320197,venueLng=-119.3053325,venueAddress='300 North Giddings Street',seriesId='series:milb-visalia:2027',seriesName='Visalia Rawhide 2027')
  base.update(action='approve',event=e,notes=f"Verified against official MLB StatsAPI game {g['gamePk']}: date, opponent, exact start, non-TBD, home ballpark coordinates. Regional Central Valley coverage; preserve one event per game under Visalia 2027 season.")
 elif old[ident]['decision']=='approval_ready_for_review' or ident in corrections:
  e.update(corrections.get(ident,{}));base.update(action='approve',event=e,notes='Reviewed public source, date/time, physical venue, category and duplicate matches. '+('Applied explicit correction: '+json.dumps(corrections[ident]) if ident in corrections else 'No unresolved content conflict.'))
 entries.append(base)
# Resolve exact street addresses for intended approvals, including incorrect non-null fallback pins.
addresses=sorted({(x['event']['venueAddress'],x['event'].get('venueCity','Fresno')) for x in entries if x['action']=='approve' and x['id'] not in games})
cachepath=OUT/'verified-geocodes.json';cache=json.loads(cachepath.read_text()) if cachepath.exists() else {}
def resolve(pair):
 key=' | '.join(pair)
 if key in cache:return key,cache[key]
 try:return key,ops.request('https://api.whatupfresno.com/review/geocode?'+urllib.parse.urlencode({'address':pair[0],'city':pair[1]}))
 except Exception as ex:return key,{'ok':False,'error':str(ex)}
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
 for key,value in pool.map(resolve,addresses):cache[key]=value;print(key,'ok',value.get('ok'),flush=True);cachepath.write_text(json.dumps(cache,indent=2)+'\n')
for x in entries:
 if x['action']!='approve' or x['id'] in games:continue
 e=x['event'];geo=cache[' | '.join((e['venueAddress'],e.get('venueCity','Fresno')))]
 if not geo.get('ok'):x.update(action='hold',notes='Address geocode needs review: '+x['notes']);continue
 e.update(venueLat=geo['data']['lat'],venueLng=geo['data']['lng'])
 if x['id']=='4ac69dc3-4f1a-4858-b140-5bd3fc7fda3b':e.pop('priceMin',None);e.pop('priceMax',None)
 x['notes']+=' Exact street address geocoded with review API; replaced untrusted fallback pin.'
(OUT/'review-plan.json').write_text(json.dumps({'received':'2026-10-29','scope':'exact 122 new pending IDs from preceding full collection; user authorizes reviewed approvals to cloud-dev','entries':entries},indent=2)+'\n')
print(collections.Counter(x['action'] for x in entries))
