from pathlib import Path
import json,collections,datetime,math,re,difflib,sys
from zoneinfo import ZoneInfo
out=Path('/home/ranveer/app/fresno-events/docs/operations/2026-10-24-promotion-review')
label=sys.argv[1] if len(sys.argv)>1 else 'after'; rows=json.loads((out/(label+'-event_candidates.json')).read_text()); events=json.loads((out/(label+'-events.json')).read_text())
active=[r for r in rows if r['status'] in ['pending_review','needs_changes','awaiting_enrichment']]
now=datetime.datetime.now(datetime.timezone.utc)
def parsed(t):
 try:return datetime.datetime.fromisoformat(t.replace('Z','+00:00'))
 except:return None
def num(t):
 try:return float(t) if t is not None else None
 except:return None
def norm(s):return re.sub('[^a-z0-9]+',' ',s.lower()).strip()
def dist(lat,lon):
 p1,p2=map(math.radians,[36.7378,lat]); dphi=math.radians(lat-36.7378);dl=math.radians(lon+119.7871)
 return 3958.8*2*math.asin(math.sqrt(math.sin(dphi/2)**2+math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2))
summary={'statuses':dict(collections.Counter(r['status'] for r in rows)),'active_by_source':{},'flags':{},'missing':{}}
for status in ['pending_review','needs_changes','awaiting_enrichment']:summary['active_by_source'][status]=dict(collections.Counter(r['source'] for r in active if r['status']==status))
flagged=[]
for r in active:
 e=r['normalized_event'];flags=[];title=e.get('title',''); desc=e.get('descriptionText') or '';start=parsed(e.get('startTs',''));end=parsed(e.get('endTs',''));venue=e.get('venueName') or ''
 if not title.strip() or not venue.strip() or not start:flags.append('missing_required_field')
 if start and start<now:flags.append('already_started')
 if end and start and end<start:flags.append('end_before_start')
 if start and start>now+datetime.timedelta(days=365):flags.append('over_one_year_ahead')
 if re.search(r'optional upgrade|ticket to (?:the )?main event.{0,15}required|gift card|court pass|fan pass|replica game ball|parking pass',title+' '+desc,re.I):flags.append('addon_merch_or_parking')
 if re.search(r'cancelled|canceled|postponed',title+' '+(' '.join(e.get('tags') or [])),re.I):flags.append('cancelled_or_postponed')
 if re.search(r'webinar|virtual event|online only|livestream.only',title+' '+desc,re.I):flags.append('possibly_virtual')
 if re.match(r'^[\d()+ -]{9,}$',venue) or venue.strip().lower() in ['fresno','clovis','tbd','tba','online']:flags.append('suspicious_venue')
 lat=num(e.get('venueLat'));lon=num(e.get('venueLng'))
 if lat is not None and lon is not None:
  if dist(lat,lon)>50:flags.append('over_50_miles_from_fresno')
 pmin=num(e.get('priceMin'));pmax=num(e.get('priceMax'))
 if pmin is not None and pmax is not None and pmin>pmax:flags.append('inverted_price_range')
 if (pmin is not None and pmin<0) or (pmax is not None and pmax<0):flags.append('negative_price')
 if (pmin or 0)>250 or (pmax or 0)>1000:flags.append('unusually_high_price')
 if pmin is None and re.search(r'\$\d',desc):flags.append('price_in_copy_missing_structured')
 if r.get('confidence_score',1)<.7:flags.append('low_confidence')
 if not (r.get('review_notes') or '').startswith('[ai]'):flags.append('no_ai_notes')
 if r.get('detail_status')=='pending':flags.append('pending_detail')
 if flags:flagged.append({'id':r['id'],'title':title,'source':r['source'],'status':r['status'],'flags':flags})
summary['flags']=dict(collections.Counter(f for r in flagged for f in r['flags']))
summary['missing']={k:sum(r['normalized_event'].get(k) in [None,''] for r in active) for k in ['descriptionText','imageUrl','venueAddress','priceMin']}
exact=collections.defaultdict(list)
for r in active:
 e=r['normalized_event'];s=parsed(e.get('startTs',''));exact[(norm(e.get('title','')),norm(e.get('venueName','')),s.isoformat() if s else '')].append(r['id'])
summary['exact_duplicates']=[{'key':key,'ids':ids} for key,ids in exact.items() if len(ids)>1]
near=[]
allfuture=[r for r in rows if r['status']!='rejected' and parsed(r['normalized_event'].get('startTs','')) and parsed(r['normalized_event']['startTs'])>now]
for r in active:
 e=r['normalized_event'];start=parsed(e.get('startTs',''))
 if not start:continue
 peers=[]
 for p in allfuture:
  if r['id']==p['id'] or r.get('occurrence_id')==p.get('occurrence_id'):continue
  pe=p['normalized_event'];ps=parsed(pe.get('startTs',''))
  if abs((start-ps).total_seconds())>21600:continue
  score=difflib.SequenceMatcher(None,norm(e.get('title','')),norm(pe.get('title',''))).ratio()
  ve=difflib.SequenceMatcher(None,norm(e.get('venueName','')),norm(pe.get('venueName',''))).ratio()
  if score>.65 and ve>.6:peers.append({'id':p['id'],'title':pe.get('title'),'source':p['source'],'status':p['status'],'similarity':round(score,2),'hours_delta':round((ps-start).total_seconds()/3600,2)})
 if peers:near.append({'id':r['id'],'title':e.get('title'),'peers':peers})
summary['near_duplicates']=near
(out/'automated-quality-checks.json').write_text(json.dumps({'summary':summary,'flagged':flagged},indent=2))
with (out/'candidate-review.jsonl').open('w') as f:
 for r in sorted(active,key=lambda r:(r['source'],r['normalized_event'].get('startTs',''),r['title'])):
  e=r['normalized_event'];start=parsed(e.get('startTs',''))
  v={'id':r['id'],'source':r['source'],'status':r['status'],'title':e.get('title'),'venue':e.get('venueName'),'city':e.get('venueCity'),'local_start':start.astimezone(ZoneInfo('America/Los_Angeles')).isoformat() if start else None,'end':e.get('endTs'),'priceMin':e.get('priceMin'),'priceMax':e.get('priceMax'),'priceNotes':e.get('priceNotes'),'category':e.get('category'),'priority':r.get('suggested_priority'),'confidence':r.get('confidence_score'),'notes':r.get('review_notes'),'description':e.get('descriptionText'),'address':e.get('venueAddress'),'externalUrl':e.get('externalUrl'),'ticketUrl':e.get('ticketUrl'),'tags':e.get('tags'),'matched_event':r.get('matched_event_id'),'canonical':r.get('canonical_candidate_id'),'raw_title':r.get('raw_payload',{}).get('title')}
  f.write(json.dumps(v)+'\n')
print(json.dumps(summary,indent=2))
