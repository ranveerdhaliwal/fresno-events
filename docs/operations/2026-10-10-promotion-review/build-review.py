from pathlib import Path
from zoneinfo import ZoneInfo
import json,csv,collections,datetime,re,math
p=Path(__file__).resolve().parent
rows=json.loads((p/'after-event_candidates.json').read_text());events=json.loads((p/'after-events.json').read_text())
before={x['id']:x for x in json.loads((p/'before-candidates.json').read_text())}
published={x['id']:x for x in json.loads((p/'published-full-pre-maintenance.json').read_text())}
audit=json.loads((p/'pre-approve-audit-full-after.json').read_text())
audit_by=collections.defaultdict(list)
for x in audit['issues']:audit_by[x['candidateId']].append(x)
same_address_matches=json.loads((p/'same-address-published-matches.json').read_text())
match_ids={x['candidate_id'] for x in same_address_matches if not x['already_matched'] and not x['occurrence_matches']}
now=datetime.datetime.now(datetime.timezone.utc)
def dt(v):
 try:return datetime.datetime.fromisoformat(v.replace('Z','+00:00'))
 except:return None
def local(v):
 t=dt(v);return t.astimezone(ZoneInfo('America/Los_Angeles')).strftime('%Y-%m-%d %a %I:%M %p') if t else v
manual={
 'd995e93e-1f1c-443f-b81f-caf14fe43e74':['Conflicting cost tiers: source $0-$802.15, proposed minimum $803; verify general admission'],
 'aab6ef91-be2e-4f7a-ab99-19d2def6da01':['Saturday sunSETS is dated Sunday Oct 11; organizer confirmation needed'],
 'cd422f3c-67f3-4a2e-8afe-6f9e27e51ab9':['Temple sealings; venue repeats event name, public access/suitability unverified'],
 '9bf8c57e-31b0-4070-a36c-d144e33ea40b':['Tom Segura: official ATG box office confirms Feb 11 at 8pm (doors 6pm); prefer this over 7pm venue/aggregator listing'],
 '264c400d-d251-41e5-96bf-56ada6a161e1':['Tom Segura: aggregator/venue 7pm conflicts with official ATG box office 8pm (doors 6pm); correct or reject weaker listing'],
 '447cb536-cf79-460f-831d-6db491a63350':['Baby Smoove: three listings at same venue/time; choose one canonical listing'],
 'd6d1783c-1293-4bcd-b9aa-48616e430b27':['Baby Smoove: three listings at same venue/time; choose one canonical listing'],
 'a4f15632-2bc9-46e1-b0ae-540fbf61150d':['Baby Smoove duplicate; previous rejection was reopened by re-scrape'],
 '7373e640-af48-4f5e-84dc-65cb48ea5cbc':['GEOWEEN: same venue/time as another listing with different ticket pricing'],
 '7e791f23-e1cc-4bde-b19f-9dcdea481e83':['GEOWEEN: same venue/time as another listing with different ticket pricing'],
 '73e0a126-9331-40ee-868e-0d0858bf0051':['Whole Vine Festival: same time as second listing with venue-name variant'],
 'c3145161-2ba2-46bb-be64-b37f680c5e90':['Whole Vine Festival: same time as second listing with venue-name variant'],
 '6a499fdd-c833-4769-8a7e-2b4dddac34ae':['Same venue/time as already published Saint James ChoirFest; avoid redundant listing/update'],
 '704d84a0-a794-4283-8ece-dba60d9b0cea':['Vineyard Wednesday: same venue/time as already published market listing'],
 '4ee0acdb-d69b-4f33-9652-7f8905111489':['Vineyard Saturday: same venue/time as already published market listing'],
 '2b31406c-c957-41be-ad54-8eb35602a033':['Strummers price is $0-$0; venue has ticket link but no displayed price, TicketWeb blocked; baseline also zero'],
 'a583be24-73f3-443a-90fa-065922bcf06a':['Strummers price is $0-$0; venue has ticket link but no displayed price, TicketWeb blocked; baseline also zero'],
 'fe936e0f-4431-492f-b246-3c307b9a9125':['Strummers price is $0-$0; venue has ticket link but no displayed price, TicketWeb blocked; baseline also zero'],
}
active=[];resolved=[];updates=[]
for r in rows:
 e=r['normalized_event'];title=e.get('title','');venue=e.get('venueName','');reasons=list(manual.get(r['id'],[]));reject=[]
 if title.strip().lower()=='placeholder':reject.append('Placeholder title and gibberish description confirmed in live source')
 if re.search(r'MVP Court Pass|Ultimate Fan Pass|Replica Game Ball',title,re.I):reject.append('Optional Globetrotters upgrade/merchandise; main-event ticket required')
 if e.get('venueCity','').lower()=='los angeles' or venue=='Los Angeles, USA':reject.append('Conference is in Los Angeles / hybrid, outside Fresno area')
 if r['status'] not in ['pending_review','needs_changes','awaiting_enrichment']:
  if reasons or reject:resolved.append({'id':r['id'],'title':title,'status':r['status'],'original_concerns':reject+reasons,'notes':r.get('review_notes')})
  continue
 if e.get('venueLat')==0 and e.get('venueLng')==0:reasons.append('Venue coordinates are 0,0; confirm known venue location before publishing')
 if not title.strip() or not venue.strip() or not dt(e.get('startTs','')):reasons.append('Missing required title, venue or valid date')
 if venue.lower() in ['read more','unknown venue','clovis','fresno','location provided after booking'] or re.fullmatch(r'[\d()+ -]{9,}',venue):reasons.append('Venue needs correction or confirmation: '+venue)
 if venue.lower() in title.lower() and len(venue)>25 and venue==title:reasons.append('Venue appears to contain event title')
 if title.lower().startswith('fashion fair family fridays') and 'July and August' in (e.get('descriptionText') or ''):reasons.append('Source copy advertises July/August activities but generated dates are in October/November')
 if 'sarper' in title.lower() and e.get('category')=='music':reasons.append('Source describes a live comedy show, but category remains music')
 if title=='Yelp Restaurant Week' and (r.get('suggested_priority') or 5)<3:reasons.append('Daily restaurant promotion received P1/P2 prominence; review priority and repeated listings')
 if title=='Bar Trivia Night at':reasons.append('Incomplete display title; add actual venue to title')
 if re.search(r'farmers? market',title,re.I) and e.get('category')=='music':reasons.append('AI/source category is music for a farmers market; correct category')
 if re.search(r'trivia',title,re.I) and e.get('category') in ['theater','wellness','sports']:reasons.append('AI/source category looks wrong for trivia: '+e['category'])
 if r.get('confidence_score',1)<.7:reasons.append('Low enrichment confidence')
 if r['status']=='awaiting_enrichment':reasons.append('Enrichment still outstanding')
 end=dt(e.get('endTs',''));start=dt(e.get('startTs',''))
 if end and start and end>=start and end<now:reject.append('Event has already ended as of review snapshot')
 elif start and start<now:reasons.append('Start already passed; verify whether ongoing or expired before approving')
 if start and end and end<start:reasons.append('End time precedes start')
 if r['status']=='pending_review' and before.get(r['id'],{}).get('status')=='approved':reasons.append('Previously approved listing reopened in pending queue; inspect published change')
 if r['status']=='needs_changes' and not r.get('matched_event_id'):reasons.append('Changed candidate has no linked published event')
 if before.get(r['id'],{}).get('status')=='rejected':reasons.append('Previously rejected candidate was reopened by this run')
 if r['id'] in match_ids:reasons.append('Similar published listing at same street address/time; review alias or doors/show-time duplicate')
 if r.get('canonical_candidate_id'):reasons.append('Linked duplicate; review the canonical primary instead')
 if r['id'] in audit_by:reasons.extend('Audit: '+x['code'] for x in audit_by[r['id']])
 baseline=published.get(r.get('matched_event_id'));changes=[]
 if r['status'] in ['pending_review','needs_changes'] and baseline:
  for nk,pk in [('title','title'),('descriptionText','description_text'),('ticketUrl','ticket_url'),('externalUrl','external_url'),('startTs','start_ts'),('endTs','end_ts'),('category','category'),('priceMin','price_min'),('priceMax','price_max'),('tags','tags'),('subcategories','subcategories'),('timezone','timezone')]:
   old,new=baseline.get(pk),e.get(nk)
   if nk in ['startTs','endTs'] and dt(old or '')==dt(new or ''):continue
   if nk in ['priceMin','priceMax'] and old is not None and new is not None and float(old)==float(new):continue
   if old!=new:changes.append({'field':nk,'published':old,'proposed':new})
  if baseline.get('hero_image_id') and not e.get('imageUrl'):reasons.append('Update would clear published hero image')
  for change in changes:
   if change['field'] in ['descriptionText','ticketUrl'] and change['published'] and not change['proposed']:reasons.append('Update would erase published '+change['field'])
  updates.append({'id':r['id'],'status':r['status'],'title':title,'matched_event_id':r.get('matched_event_id'),'changes':changes,'notes':'Current patchApprovedEvent path writes description/ticket fields but does not write price/category/tags; price/category differences are candidate-quality discrepancies, not proven published overwrites.'})
 if r['source']=='venunite' and not e.get('externalUrl') and not e.get('ticketUrl'):reasons.append('No public event/ticket URL; upstream wrapper destinations were dropped')
 reasons=list(dict.fromkeys(reasons));reject=list(dict.fromkeys(reject))
 if reject:decision='recommend_reject'
 elif r['source']=='scrape:www.fresnofair.com':
  decision='review_fair_batch';reasons.append('Fair daily relink collapsed different performance times; review grouping before approving')
 elif reasons:decision='hold'

 elif r['status']=='needs_changes':decision='proposed_update'
 else:decision='proposed_approve'
 active.append({'id':r['id'],'status':r['status'],'source':r['source'],'title':title,'venue':venue,'local_start':local(e.get('startTs','')),'local_end':local(e.get('endTs','')) if e.get('endTs') else '', 'category':e.get('category'),'priority':r.get('suggested_priority'),'price_min':e.get('priceMin'),'price_max':e.get('priceMax'),'confidence':r.get('confidence_score'),'decision':decision,'reasons':reject+reasons,'external_url':e.get('externalUrl'),'ticket_url':e.get('ticketUrl'),'description':e.get('descriptionText'),'matched_event_id':r.get('matched_event_id'),'canonical_candidate_id':r.get('canonical_candidate_id')})
active.sort(key=lambda x:(x['decision'],x['source'],x['local_start'] or '',x['title']))
with (p/'review-candidates.csv').open('w',newline='') as f:
 writer=csv.DictWriter(f,fieldnames=list(active[0]));writer.writeheader()
 for x in active:writer.writerow({**x,'reasons':'; '.join(x['reasons'])})
summary={'generated_at':now.isoformat(),'statuses':dict(collections.Counter(x['status'] for x in rows)), 'active_by_source':{s:dict(collections.Counter(x['source'] for x in active if x['status']==s)) for s in ['pending_review','needs_changes','awaiting_enrichment']},'recommendations':dict(collections.Counter(x['decision'] for x in active)), 'reason_counts':dict(collections.Counter(reason for x in active for reason in x['reasons'])),'audit':audit['summary'],'published_events':len(events),'published_scheduled':sum(x['status']=='scheduled' for x in events),'remaining_pending_detail':sum(x.get('detail_status')=='pending' for x in rows if x['status'] in ['pending_review','needs_changes','awaiting_enrichment'])}
(p/'review-summary.json').write_text(json.dumps(summary,indent=2))
(p/'review-decisions.json').write_text(json.dumps({'summary':summary,'groups':{d:[x['id'] for x in active if x['decision']==d] for d in summary['recommendations']},'candidates':active,'resolved_concerns':resolved},indent=2))
(p/'proposed-update-diffs.json').write_text(json.dumps(updates,indent=2))
print(json.dumps(summary,indent=2))
print('resolved',len(resolved))
