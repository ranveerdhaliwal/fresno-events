"""Read-only review packet for this full run; no approvals or publication writes."""
from pathlib import Path
from zoneinfo import ZoneInfo
import json,datetime,collections,csv,difflib,re,math
OUT=Path(__file__).parent
load=lambda name:json.loads((OUT/name).read_text())
before={r['id']:r for r in load('approved-event_candidates.json')};rows=load('final-event_candidates.json');published={e['id']:e for e in load('final-events.json')};oldpub={e['id']:e for e in load('approved-events.json')};now=datetime.datetime.now(datetime.timezone.utc);pac=ZoneInfo('America/Los_Angeles')
parse=lambda s:datetime.datetime.fromisoformat(s.replace('Z','+00:00'))
normalize=lambda s:re.sub('[^a-z0-9]','',str(s or '').lower())
active={'pending_review','needs_changes','awaiting_enrichment'}
byocc=collections.defaultdict(list)
for r in rows:
 if r.get('occurrence_id') and r['status']!='rejected':byocc[r['occurrence_id']].append(r)

new=[r for r in rows if r['id'] not in before]
changed=[r for r in rows if r['id'] in before and (r['status']!=before[r['id']]['status'] or r['normalized_event']!=before[r['id']]['normalized_event'])]
bydate=collections.defaultdict(list)
for e in published.values():
 if e['status']=='scheduled':bydate[parse(e['start_ts']).astimezone(pac).date()].append(e)
manual=load('review-overrides.json') if (OUT/'review-overrides.json').exists() else {}
ai_backlog={r['id'] for r in load('ai-backlog.json')['candidates']}
records=[];plan=[]
for row in new+changed:
 override=manual.get(row['id'],{});corrections=dict(override.get('event_patch',{}));e={**row['normalized_event'],**corrections};dt=parse(e['startTs']);local=dt.astimezone(pac);reasons=[];status=row['status'];existing=published.get(row.get('matched_event_id'))
 reasons.extend(override.get('hold_reasons', []))
 fair=row['source']=='scrape:www.fresnofair.com' or e.get('venueName') in ['Big Fresno Fair','Fresno Fairgrounds','Paul Paul Theatre'] or str(e.get('seriesId','')).startswith(('series:bigfresnofair:','series:fresno-fairgrounds'))
 if status=='rejected':decision='rejected'
 elif status=='duplicate':decision='duplicate_linked'
 elif status=='approved':decision='already_published'
 else:
  if status=='awaiting_enrichment' or row['id'] in ai_backlog:reasons.append('AI enrichment is pending while Gemini credits are depleted')
  if dt<now:reasons.append('Start has passed; confirm continuing duration before publication')
  if e.get('timeUnknown') or (local.hour,local.minute,local.second)==(23,59,59):reasons.append('Unannounced/placeholder start time')
  if local.hour<6 or (local.hour==6 and e.get('category') in ['music','nightlife','comedy']):reasons.append('Unexpected overnight/morning start; verify AM/PM/date')
  end=e.get('endTs')
  if end and parse(end)<=dt:reasons.append('End is not after start')
  if end and parse(end)-dt>datetime.timedelta(days=1):reasons.append('Multi-day duration needs verified daily hours')
  if not(e.get('ticketUrl') or e.get('externalUrl')):reasons.append('Missing public event or ticket URL')
  if not e.get('venueAddress') or normalize(e.get('venueAddress')) in ['fresno','clovis'] or normalize(e.get('venueName')) in ['fresno','clovis','restaurantofthenight','venuetobeannounced']:reasons.append('Physical venue/address unconfirmed')
  lat=e.get('venueLat');lng=e.get('venueLng')
  if not isinstance(lat,(float,int)) or not isinstance(lng,(float,int)) or not lat or not lng:reasons.append('Missing or invalid map coordinates')
  elif not(36.0<lat<37.5 and -120.7<lng<-118.9):reasons.append('Map pin outside local coverage; verify')
  if (e.get('venueCity') or '').lower() in ['moraga','spokane','tarzana','corona','berkeley','berkeley, calif.','pullman','usaf academy']:reasons.append('Out-of-area event')
  if (e.get('priceMin') or 0)>=150:reasons.append('Check minimum admission price versus premium/table/package tier')
  if e.get('priceMin')==0 and e.get('priceMax')==0 and e.get('category') in ['music','comedy','nightlife']:reasons.append('Confirm genuinely free admission instead of a zero-price placeholder')
  if local.date().isoformat()=='2026-11-26' and e.get('seriesId'):reasons.append('Confirm Thanksgiving occurrence rather than ordinary weekly recurrence')
  if 'Fashion Fair Family Fridays' in e['title']:reasons.append('Verify November recurrence; source copy previously advertised July/August')
  if 'Vibez' in e.get('venueName',''):reasons.append('Known unresolved AM/PM conflict')
  if 'Tap & Cellar' in e.get('venueName',''):reasons.append('Known organizer versus aggregator time conflict')
  if 'trivia' in e['title'].lower() and e.get('category') in ['sports','theater']:corrections['category']='community'
  for pub in bydate[local.date()]:
   if pub['id']==row.get('matched_event_id'):continue
   venue=pub.get('venues') or {};samevenue=normalize(e.get('venueName'))==normalize(venue.get('name')) or (normalize(e.get('venueAddress')) and normalize(e.get('venueAddress'))==normalize(venue.get('address')))
   ratio=difflib.SequenceMatcher(None,normalize(e['title']),normalize(pub['title'])).ratio()
   if samevenue and abs((parse(pub['start_ts'])-dt).total_seconds())<=5400 and ratio>.65:reasons.append('Potential already-published performance '+pub['id'])
  # Same-ticket sources can disagree because the venue advertises access time.
  for peer in byocc.get(row.get('occurrence_id'),[]):
   if peer['id']==row['id'] or peer['source']!='ticketmaster':continue
   pe=peer['normalized_event'];doors=pe.get('doorsTs')
   if doors and parse(doors)==dt and parse(pe['startTs'])!=dt:
    corrections.update(startTs=pe['startTs'],doorsTs=doors)
   elif parse(pe['startTs'])!=dt and peer.get('canonical_candidate_id')==row['id']:
    reasons.append('Linked ticket source disagrees on date/time: '+pe['startTs'])
  proposed={**e,**corrections}
  if existing:
   if existing['status']!='scheduled':reasons.append('Matched publication intentionally '+existing['status']+'; keep its reviewed state')
   for field,column in {'ticketUrl':'ticket_url','descriptionText':'description_text','descriptionHtml':'description_html','endTs':'end_ts','priceMin':'price_min','priceMax':'price_max','seriesId':'series_id','seriesName':'series_name','doorsTs':'doors_ts'}.items():
    if proposed.get(field) in [None,''] and existing.get(column) not in [None,'']:
     proposed[field]=existing[column];corrections[field]=existing[column]
   if existing.get('doors_ts') and parse(existing['doors_ts'])==dt and parse(existing['start_ts'])!=dt:
    proposed['startTs']=existing['start_ts'];proposed['doorsTs']=existing['doors_ts'];corrections.update(startTs=existing['start_ts'],doorsTs=existing['doors_ts'])
   if parse(existing['start_ts'])!=parse(proposed['startTs']):reasons.append('Review changed published start time')
   if existing.get('price_min') is not None and proposed.get('priceMin')==0 and existing['price_min']>0:reasons.append('Review paid-to-free price change')
  if proposed.get('priceMin')==0 and proposed.get('priceMax')==0 and proposed.get('category') in ['music','comedy','nightlife'] and not override.get('verified_free'):
   reason='Confirm genuinely free admission instead of a zero-price placeholder'
   if reason not in reasons:reasons.append(reason)
  if row.get('canonical_candidate_id'):reasons.append('Linked candidate: approve primary only')
  if fair:decision='fair_separate';reasons.append('Keep fair/fairgrounds performance review separate')
  elif override.get('decision') in {'recommend_rejection', 'review_state_churn'}:decision=override['decision']
  elif reasons:decision='hold_for_review'
  elif existing:decision='ready_update_with_preserved_fields' if corrections else 'ready_update'
  else:decision='ready_approval_with_corrections' if corrections else 'ready_approval'
  if decision.startswith('ready_'):plan.append({'id':row['id'],'expected_status':status,'expected_updated_at':row['updated_at'],'matched_event_id':row.get('matched_event_id'),'proposed_event':proposed,'corrections':corrections,'notes':override.get('notes','Reviewed source fields and validation. Structured data meets existing review requirements; no new model enrichment succeeded in this run. Recommendation only; not executed.'),'verification_source':override.get('source')})
 records.append({'id':row['id'],'new_this_run':row['id'] not in before,'status':status,'decision':decision,'source':row['source'],'title':e['title'],'local_start':local.isoformat(),'venue':e.get('venueName'),'city':e.get('venueCity'),'address':e.get('venueAddress'),'price_min':e.get('priceMin'),'price_max':e.get('priceMax'),'matched_event_id':row.get('matched_event_id'),'canonical_candidate_id':row.get('canonical_candidate_id'),'external_url':e.get('externalUrl'),'ticket_url':e.get('ticketUrl'),'reasons':'; '.join(reasons),'corrections':json.dumps(corrections)})
fields=list(records[0]) if records else ['id','status','decision','title']
for name,selected in [('review-candidates.csv',records),('new-candidates.csv',[r for r in records if r['new_this_run']]),('changed-candidates.csv',[r for r in records if not r['new_this_run']]),('ready-approvals.csv',[r for r in records if r['decision'].startswith('ready_approval')]),('ready-updates.csv',[r for r in records if r['decision'].startswith('ready_update')]),('held-events.csv',[r for r in records if r['decision']=='hold_for_review']),('recommend-rejection.csv',[r for r in records if r['decision']=='recommend_rejection']),('review-state-churn.csv',[r for r in records if r['decision']=='review_state_churn']),('fair-separate.csv',[r for r in records if r['decision']=='fair_separate'])]:
 with (OUT/name).open('w') as f:w=csv.DictWriter(f,fieldnames=fields);w.writeheader();w.writerows(selected)
(OUT/'recommended-plan.json').write_text(json.dumps({'execution':'not_authorized_or_executed; recommendations from this full run','entries':plan},indent=2)+'\n')
tracking={'last_seen_at','updated_at'}
changedpub=[ident for ident,e in oldpub.items() if {k:v for k,v in e.items() if k not in tracking|{'venues'}}!={k:v for k,v in published[ident].items() if k not in tracking|{'venues'}}]
summary={'new_candidates':len(new),'new_statuses':dict(collections.Counter(r['status'] for r in new)),'changed_candidate_rows':len(changed),'decisions':dict(collections.Counter(r['decision'] for r in records)),'new_decisions':dict(collections.Counter(r['decision'] for r in records if r['new_this_run'])),'published_records':len(published),'scheduled_records':sum(e['status']=='scheduled' for e in published.values()),'new_publications':len(set(published)-set(oldpub)),'all_published_ids_retained':set(oldpub)<=set(published),'unexpected_published_content_changes':changedpub,'hidden_two_remain_hidden':all(published[i]['status']=='unpublished' for i in ['78638ac5-c3ef-45f6-a922-7e346bce58ff','defee161-3791-45d5-8435-d2c67e5074f8']),'superseded_six_remain_superseded':sum(e['status']=='superseded' for e in published.values())==6,'awaiting_enrichment':sum(r['status']=='awaiting_enrichment' for r in rows),'pending_detail':sum(r.get('detail_status')=='pending' and r['status'] in active for r in rows)}
(OUT/'review-summary.json').write_text(json.dumps(summary,indent=2)+'\n');print(json.dumps(summary,indent=2))
