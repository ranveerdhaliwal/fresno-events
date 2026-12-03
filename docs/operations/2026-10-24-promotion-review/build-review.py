from pathlib import Path
from datetime import datetime,timedelta,timezone
from zoneinfo import ZoneInfo
import json,csv,re,collections,difflib,math
p=Path(__file__).parent;old=p.parent/'2026-10-10-promotion-review';now=datetime.now(timezone.utc);tz=ZoneInfo('America/Los_Angeles')
rows=json.load(open(p/'after-event_candidates.json'));events=json.load(open(p/'after-events.json'));before={r['id']:r for r in json.load(open(p/'before-event_candidates.json'))};eb={e['id']:e for e in events};by={r['id']:r for r in rows};audit=json.load(open(p/'pre-approve-audit-full-after.json'));ab=collections.defaultdict(list)
for issue in audit['issues']:ab[issue['candidateId']].append(issue['code'])
editorial_ids={r['id'] for r in json.load(open(p/'editorial-proposals.json'))['candidates']}
previous=json.load(open(old/'authorized-decisions.json'));held=set(previous['groups']['hold']);prior={r['id']:r for r in previous.get('candidates',[])}
def dt(s):
 try:return datetime.fromisoformat(s.replace('Z','+00:00'))
 except:return None
def local(s):return dt(s).astimezone(tz).strftime('%Y-%m-%d %a %I:%M %p') if dt(s) else ''
def norm(s):return re.sub('[^a-z0-9]+',' ',str(s).lower()).strip()
def changed(r):
 b=before.get(r['id']);return not b or b['normalized_event']!=r['normalized_event'] or b['status']!=r['status']
def stage(r):
 d=r['normalized_event'].get('descriptionText','');return d.split('\n')[0].removeprefix('Location at the Fair: ').rstrip('.') if d.startswith('Location at the Fair: ') else ''
active=[];diffs=[];matches=[]
for r in rows:
 if r['status'] not in ['pending_review','needs_changes','awaiting_enrichment']:continue
 n=r['normalized_event'];flags=list(ab[r['id']]);t=dt(n.get('startTs',''));end=dt(n.get('endTs',''));title=n.get('title','');venue=n.get('venueName','');new=r['id'] not in before
 if r['id'] in before and before[r['id']]['status']=='rejected':flags.append('Previously rejected row reopened after a source change; verify original reason')
 if 'titus' in title.lower() and r['source']=='api:visitfresnocounty':flags.append('Suspect daily recurrence: official Tower copy specifies Oct 24, 8pm show / 7pm doors; verify extra dates and show-vs-doors time')
 if 'fashion fair family fridays' in title.lower():flags.append('Existing recurrence concern: source copy was July/August, verify November occurrence')
 if 'stories' in title.lower() and 'harvest' in title.lower():flags.append('Possible duplicate Fall Festival at YoVille: two titles share Nov 7 at 4pm, but one description says Nov 22; verify date and canonical event')
 if r['source_event_id']=='venue:rainbow-ballroom:AOmd':flags.append('Known MESAS/table-reservation ticket; verify separate event versus add-on')
 if r['id'] in editorial_ids:flags.append('Unapplied editorial correction proposal; review exact diff before approving')
 if r['id']=='43166831-f82b-46fa-84cc-adc564722915':flags.append('Incorrect old ABBA link cleared; review Beatles program/time as a separate unreviewed performance')
 if r['id'] in held:flags += prior.get(r['id'],{}).get('reasons',[]) or ['Original unresolved hold']
 if not title.strip() or not venue.strip() or not t:flags.append('Missing required title, venue or date')
 if t and t<now:flags.append('Start already passed; check duration before approving')
 if t and now<=t<now+timedelta(hours=1):flags.append('Starts within one hour; recheck timing before approval')
 if end and end<now:flags.append('Event has ended')
 if end and t and end<t:flags.append('End precedes start')
 if 'saturday sunsets' in title.lower() and t and t.astimezone(tz).weekday()!=5:flags.append('Saturday title conflicts with Sunday date; organizer confirmation needed')
 if re.fullmatch(r'(fresno|clovis),?\s+(ca|california)',venue.strip(),re.I):flags.append('City-only venue needs a specific location')
 if not n.get('category'):flags.append('Category missing after source refresh; check enrichment output')
 if title.strip().lower().endswith((' at',' vs')):flags.append('Incomplete title; include the specific venue or opponent')
 if 'trivia' in title.lower() and n.get('category')=='sports':flags.append('Trivia classified as sports; review category')
 if n.get('timeUnknown'):flags.append('Start time not verified by the source')
 if t and t.astimezone(tz).strftime('%H:%M:%S')=='23:59:59':flags.append('End-of-day placeholder timestamp; confirm actual event time')
 if r['source']=='api:gobulldogs' and t and t.astimezone(tz).strftime('%H:%M')=='00:00':flags.append('Midnight sports start is likely TBA; verify game time')
 if t and t.astimezone(tz).hour<12 and re.search('trivia|karaoke',title,re.I) and re.search('bar|lounge|grill|brew|tap|cellar|pub',venue,re.I):flags.append('Morning nightlife timestamp; verify AM/PM with organizer')
 if r['status']=='awaiting_enrichment':flags.append('Awaiting enrichment')
 if r.get('detail_status')=='pending':flags.append('Detail backfill incomplete')
 if n.get('venueLat')==0 and n.get('venueLng')==0:flags.append('Zero venue coordinates')
 if venue.strip().lower() in ['read more','fresno','clovis','downtown fresno','online','tbd','tba'] or re.match(r'^[\d()+ -]{9,}$',venue):flags.append('Venue needs confirmation')
 if n.get('venueCity','').lower() in ['los angeles','corona','san francisco','sacramento']:flags.append('Possibly outside Fresno region')
 if re.search(r'mvp court pass|ultimate fan pass|replica game ball|\bmesas\b|\bparking pass\b|placeholder',title,re.I):flags.append('Possible add-on, merchandise or placeholder')
 if re.search(r'\bchurch\b|temple|sealings',venue+' '+title,re.I):flags.append('Check public access and editorial suitability')
 prices=[n.get('priceMin'),n.get('priceMax')]
 if all(isinstance(v,(float,int)) for v in prices) and prices[0]>prices[1]:flags.append('Inverted price range')
 if isinstance(prices[0],(int,float)) and prices[0]>250 or isinstance(prices[1],(int,float)) and prices[1]>1000:flags.append('High ticket tier; confirm general admission price')
 if isinstance(prices[1],(int,float)) and prices[0]==0 and prices[1]>0 and n.get('isFree') is not True:flags.append('Zero minimum mixed with paid ticket tiers; verify free RSVP versus general admission')
 if prices==[0,0] and n.get('isFree') is not True and n.get('ticketUrl') and not re.search('free admission|admission is free',n.get('descriptionText',''),re.I):flags.append('Zero price with ticket link; confirm free admission')
 if t and n.get('seriesId') and 'grizzlies' in str(n.get('seriesId')).lower() and str(t.astimezone(tz).year) not in str(n.get('seriesId')):flags.append('Grizzlies season parent year disagrees with game year; correct parent to 2027 before approving the time update')
 if t and n.get('category')=='sports' and t.astimezone(tz).strftime('%H:%M')=='00:00':flags.append('Midnight sports time appears to be an unscheduled-time placeholder; hold until start time is confirmed')
 if t and n.get('category') in ['music','comedy','theater'] and t.astimezone(tz).hour<8:flags.append('Overnight performance time; source may be using a placeholder instead of the show time')
 if t and n.get('category') in ['family','education'] and t.astimezone(tz).hour<6:flags.append('Overnight family/workshop time; verify AM/PM and source timezone')
 if t and re.search('rave|geoween|nightclub',title+' '+venue,re.I) and t.astimezone(tz).hour<12:flags.append('Morning nightclub/rave start conflicts with event context; check source time')
 if 'trivia' in title.lower() and 'tap' in venue.lower() and 'cellar' in venue.lower() and t and (t.astimezone(tz).weekday()!=3 or t.astimezone(tz).strftime('%H:%M')!='19:00'):flags.append('Organizer Sunset Trivia currently lists Tap & Cellar Thursdays at 7pm; aggregator time/day conflicts')
 if 'placeholder' in str(n.get('externalUrl','')).lower() or 'placeholder' in str(n.get('ticketUrl','')).lower():flags.append('Ticket URL retains a placeholder slug; may be an old draft URL, verify current ticket page before approval')
 if 'geoween' in title.lower():flags.append('Multiple GEOWEEN listings at Los Arcos with 9am/8pm/9pm starts; choose one verified canonical listing')
 if 'durand jones' in title.lower():flags.append('Same-night Durand Jones listing pair; one source describes a $172 VIP package rather than ordinary admission')
 if 'vip package details' in (n.get('descriptionText') or '').lower():flags.append('VIP package payload; verify standalone show versus upgrade and avoid showing VIP cost as general admission')
 lat=n.get('venueLat');lng=n.get('venueLng')
 if isinstance(lat,(int,float)) and isinstance(lng,(int,float)) and (lat or lng):
  rad=math.pi/180;distance=3958.8*2*math.asin(min(1,math.sqrt(math.sin((lat-36.7378)*rad/2)**2+math.cos(lat*rad)*math.cos(36.7378*rad)*math.sin((lng+119.7871)*rad/2)**2)))
  if distance>50:flags.append('Venue coordinates are over 50 miles from Fresno; check venue identity and source geocoding')
 if r['source']=='scrape:www.fresnofair.com' or str(n.get('seriesId','')).startswith('series:bigfresnofair:') or re.search(r'big fresno fair|fresno fairgrounds',title+' '+venue,re.I):group='fair_separate_review'
 elif r['id'] in held:group='original_hold'
 elif flags:group='flagged_review'
 elif r['matched_event_id'] or r['status']=='needs_changes':group='proposed_update'
 else:group='proposed_approve'
 e=eb.get(r['matched_event_id']);delta={}
 if e:
  pairs={'title':'title','startTs':'start_ts','endTs':'end_ts','descriptionText':'description_text','category':'category','priceMin':'price_min','priceMax':'price_max','tags':'tags','ticketUrl':'ticket_url','seriesId':'series_id'}
  for nk,ek in pairs.items():
   if n.get(nk)!=e.get(ek):delta[nk]={'published':e.get(ek),'proposed':n.get(nk)}
  if delta:diffs.append({'id':r['id'],'event_id':e['id'],'title':title,'differences':delta})
 # Same-address/time check complements occurrence matching; never collapse Fair sets here.
 if group not in ['fair_separate_review','original_hold'] and t:
  address=norm(n.get('venueAddress',''))
  if address:
   for e in events:
    if e['status']!='scheduled' or e['id']==r['matched_event_id'] or e['occurrence_id']==r['occurrence_id']:continue
    et=dt(e['start_ts']);v=e.get('venues') or {};v=v[0] if isinstance(v,list) and v else v
    if not et or abs((et-t).total_seconds())>3600 or norm(v.get('address',''))!=address:continue
    score=difflib.SequenceMatcher(None,norm(title),norm(e['title'])).ratio()
    if score>.65:
     flags.append('Possible already-published show at same address within one hour');matches.append({'candidate_id':r['id'],'title':title,'event_id':e['id'],'published_title':e['title'],'hours_delta':(et-t).total_seconds()/3600,'similarity':round(score,2)});group='flagged_review';break
 active.append({'id':r['id'],'status':r['status'],'source':r['source'],'title':title,'venue':venue,'local_start':local(n.get('startTs')),'local_end':local(n.get('endTs')),'new_this_run':new,'changed_this_run':changed(r),'decision':group,'reasons':'; '.join(dict.fromkeys(flags)),'category':n.get('category'),'priority':r.get('suggested_priority'),'price_min':n.get('priceMin'),'price_max':n.get('priceMax'),'stage':stage(r),'parent':n.get('seriesId'),'matched_event_id':r['matched_event_id'],'canonical_candidate_id':r['canonical_candidate_id'],'external_url':n.get('externalUrl'),'ticket_url':n.get('ticketUrl'),'description':n.get('descriptionText')})
# Flag similar pending peers as proposals, without merging or changing any data.
peer_matches=[]
for index,left in enumerate(active):
 if left['decision']=='fair_separate_review':continue
 ln=by[left['id']]['normalized_event'];lt=dt(ln.get('startTs',''))
 if not lt or lt<now:continue
 for right in active[index+1:]:
  if right['decision']=='fair_separate_review':continue
  rn=by[right['id']]['normalized_event'];rt=dt(rn.get('startTs',''))
  if not rt or abs((lt-rt).total_seconds())>900:continue
  if by[left['id']]['occurrence_id']==by[right['id']]['occurrence_id']:continue
  lv=norm(ln.get('venueName','')).replace(' ','');rv=norm(rn.get('venueName','')).replace(' ','')
  la=norm(ln.get('venueAddress',''));ra=norm(rn.get('venueAddress',''))
  if not ((lv and lv==rv) or (la and la==ra)):continue
  a=norm(left['title']);btitle=norm(right['title']);score=difflib.SequenceMatcher(None,a,btitle).ratio()
  if score<.68 and not (len(a)>12 and (a in btitle or btitle in a)):continue
  peer_matches.append({'left_id':left['id'],'right_id':right['id'],'left_title':left['title'],'right_title':right['title'],'local_start':left['local_start'],'similarity':round(score,2)})
  for row,other in [(left,right),(right,left)]:
   row['reasons']+='; Possible pending duplicate at same venue/time: '+other['id']
   if row['decision'] in ['proposed_approve','proposed_update']:row['decision']='flagged_review'
(p/'pending-peer-matches.json').write_text(json.dumps(peer_matches,indent=2)+'\n')
active.sort(key=lambda r:(dt(by[r['id']]['normalized_event'].get('startTs','')) or now+timedelta(days=36500),r['title']))
for filename,data in [('review-candidates.csv',active),('new-candidates.csv',[r for r in active if r['new_this_run']]),('changed-candidates.csv',[r for r in active if r['changed_this_run'] and not r['new_this_run']]),('fair-separate-review.csv',[r for r in active if r['decision']=='fair_separate_review']),('fair-upcoming-review.csv',[r for r in active if r['decision']=='fair_separate_review' and dt(by[r['id']]['normalized_event'].get('startTs','')) and dt(by[r['id']]['normalized_event']['startTs'])>=now]),('proposed-approvals.csv',[r for r in active if r['decision']=='proposed_approve']),('proposed-updates.csv',[r for r in active if r['decision']=='proposed_update']),('flagged-review.csv',[r for r in active if r['decision']=='flagged_review'])]:
 with (p/filename).open('w',newline='') as f:
  w=csv.DictWriter(f,fieldnames=list(active[0]));w.writeheader();w.writerows(data)
summary={'generated_at':now.isoformat(),'statuses':dict(collections.Counter(r['status'] for r in rows)),'groups':dict(collections.Counter(r['decision'] for r in active)),'candidate_total':len(rows),'new_candidates_total':sum(r['id'] not in before for r in rows),'new_candidates_active':sum(r['new_this_run'] for r in active),'changed_active':sum(r['changed_this_run'] and not r['new_this_run'] for r in active),'active_by_source':{s:dict(collections.Counter(r['source'] for r in active if r['status']==s)) for s in ['pending_review','needs_changes','awaiting_enrichment']},'published_total':len(events),'published_scheduled':sum(e['status']=='scheduled' for e in events),'pending_detail':sum(r['detail_status']=='pending' for r in rows if r['status'] in ['pending_review','needs_changes','awaiting_enrichment']),'audit':audit['summary'],'original_holds_now':dict(collections.Counter(by[i]['status'] for i in held))}
(p/'review-summary.json').write_text(json.dumps(summary,indent=2)+'\n');(p/'review-decisions.json').write_text(json.dumps({'summary':summary,'groups':{g:[r['id'] for r in active if r['decision']==g] for g in summary['groups']},'candidates':active},indent=2)+'\n');(p/'proposed-update-diffs.json').write_text(json.dumps(diffs,indent=2)+'\n');(p/'same-address-matches.json').write_text(json.dumps(matches,indent=2)+'\n');print(json.dumps(summary,indent=2))
