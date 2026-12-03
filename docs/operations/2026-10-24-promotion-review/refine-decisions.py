"""Review recommendations only: explicit rejections, corrections and canonical choices."""
from pathlib import Path
from datetime import datetime,timedelta,timezone
from zoneinfo import ZoneInfo
import json,csv,collections,re,difflib
p=Path(__file__).parent;tz=ZoneInfo('America/Los_Angeles');now=datetime.now(timezone.utc)
doc=json.loads((p/'review-decisions.json').read_text());items=doc['candidates']
rows={r['id']:r for r in json.loads((p/'after-event_candidates.json').read_text())}
games=json.loads((p/'milb-season-evidence.json').read_text())['home_games']
by_date=collections.defaultdict(list)
for g in games:by_date[g['officialDate']].append(g)
milb={r['source_event_id']:r for r in rows.values() if r['source']=='api:milb'}
issues={i['candidateId'] for i in json.loads((p/'pre-approve-audit-full-after.json').read_text())['issues'] if i.get('severity')=='error'}
proposals={r['id']:r for r in json.loads((p/'editorial-proposals.json').read_text())['candidates']}
links=[]
def dt(s):
    try:return datetime.fromisoformat(s.replace('Z','+00:00'))
    except:return None
def normal(s):return re.sub(r'[^a-z0-9]+',' ',s.lower()).strip()
def decide(item,action,note):item['decision']=action;item['reasons']=note
for item in items:
    r=rows[item['id']];n=r['normalized_event'];start=dt(n.get('startTs',''));end=dt(n.get('endTs',''));title=n.get('title','')
    if item['decision']=='fair_separate_review':continue
    if n.get('venueCity','').strip().lower()=='new orleans':
        decide(item,'proposed_reject','Neutral-site basketball game in New Orleans, Louisiana; outside the Fresno calendar despite the vs title');continue
    if r['id'] in ['0c917ab0-590a-4ce2-a949-f401271cb11b','0a3ea6fa-f30e-4de1-b4d5-689620277cc4','e0d1707f-e67e-49db-833a-e345201f361c']:
        decide(item,'proposed_reject','Reject bad Downtown Fresno 4am/noon-UTC placeholder update; retain the existing published ticket-source time and event history');continue
    if r['source']=='ticketmaster' and 'fresno grizzlies' in title.lower() and start:
        day=start.astimezone(tz).date().isoformat();possible=by_date.get(day,[])
        if len(possible)==1:
            g=possible[0];canonical=milb.get(str(g['gamePk']))
            if canonical and canonical.get('matched_event_id') and normal(g['opponent']) in normal(title):
                decide(item,'proposed_reject','Redundant Ticketmaster TBA/midnight copy of an existing MiLB home game; retain the MiLB record and its confirmed-time update')
                links.append({'rejected_candidate_id':r['id'],'canonical_candidate_id':canonical['id'],'published_event_id':canonical['matched_event_id'],'game_pk':g['gamePk'],'official_date':g['officialDate'],'confirmed_start':g['gameDate']})
                continue
    if r['source']=='api:visitfresnocounty' and 'christopher titus' in title.lower() and start and start.astimezone(tz).date().isoformat()!='2026-10-24':
        decide(item,'proposed_reject','False daily recurrence: official Tower ticket source lists only Oct24,2026 (7pm doors/8pm show)');continue
    if r['id']=='61a0d40a-dcc2-469f-bfc6-4590f2a3259e':
        decide(item,'proposed_reject','Redundant $172 VIP-package listing for the same Durand Jones concert; retain normal show fa1a4a7b-6eee-41f9-9355-652942964413');continue
    if r['id']=='1219fd38-1e47-4112-a8c7-4662b3e81804':
        decide(item,'proposed_reject','Redundant Harvest festival entry with stale November22 description; retain fuller source9539 for Nov7,2026,4–7pm at YoVille');continue
    if end and end<now:
        decide(item,'proposed_reject','Event has ended; reject the stale candidate only, retaining any existing published event history');continue
    if start and start.astimezone(tz).date()<now.astimezone(tz).date()-timedelta(days=1) and not end and n.get('category') in ['music','comedy','nightlife','sports','food_drink'] and not re.search(r'on display|exhibition|runs through|throughout|ongoing',n.get('descriptionText') or '',re.I):
        decide(item,'proposed_reject','Past dated performance/game/market occurrence with no future end; reject stale candidate, preserving published history');continue
    if r['id'] in proposals:
        decide(item,'correction_before_approval','; '.join(proposals[r['id']]['reasons']));continue
    if r['id']=='fdf4bb0c-2f3a-4f46-96d1-ac797f299c0d' and r['id'] not in issues:
        decide(item,'proposed_update' if r.get('matched_event_id') else 'proposed_approve','Current fuller source9539 confirms Nov7,2026,4–7pm,free,YoVille; use as canonical instead of stale-copy9534');continue
    if r['id']=='fa1a4a7b-6eee-41f9-9355-652942964413' and r['id'] not in issues:
        decide(item,'proposed_update' if r.get('matched_event_id') else 'proposed_approve','Retain ordinary Ticketmaster Durand Jones concert Mar12,2027,8pm at Tioga Sequoia; reject separate VIP-only source; general-admission price remains unspecified');continue
    if item['decision'] in ['proposed_approve','proposed_update'] and r['id'] in issues:
        decide(item,'flagged_review','Structural duplicate/slug audit blocker; resolve before publication')
(p/'grizzlies-canonical-links.json').write_text(json.dumps(links,indent=2)+'\n')
groups={g:[r['id'] for r in items if r['decision']==g] for g in sorted({r['decision'] for r in items})}
assert sum(map(len,groups.values()))==len(items)
assert not (set(groups.get('proposed_reject',[]))&set(groups.get('fair_separate_review',[])))
for action in ['proposed_approve','proposed_update']:
    assert not set(groups.get(action,[]))&issues
doc['groups']=groups;doc['summary']['groups']={g:len(ids) for g,ids in groups.items()};doc['summary']['recommendations_generated_at']=now.isoformat();doc['summary']['recommendations_applied']=False
(p/'review-decisions.json').write_text(json.dumps(doc,indent=2)+'\n');(p/'review-summary.json').write_text(json.dumps(doc['summary'],indent=2)+'\n')
files={'proposed_approve':'proposed-approvals.csv','proposed_update':'proposed-updates.csv','proposed_reject':'proposed-rejections.csv','correction_before_approval':'corrections-before-approval.csv','flagged_review':'flagged-review.csv','fair_separate_review':'fair-separate-review.csv','original_hold':'original-holds.csv'}
for group,filename in files.items():
    with (p/filename).open('w',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(items[0]));w.writeheader();w.writerows(r for r in items if r['decision']==group)
with (p/'review-candidates.csv').open('w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(items[0]));w.writeheader();w.writerows(items)
for filename,selected in [('new-candidates.csv',[r for r in items if r['new_this_run']]),('changed-candidates.csv',[r for r in items if r['changed_this_run'] and not r['new_this_run']]),('fair-upcoming-review.csv',[r for r in items if r['decision']=='fair_separate_review' and dt(rows[r['id']]['normalized_event'].get('startTs','')) and dt(rows[r['id']]['normalized_event']['startTs'])>=now])]:
    with (p/filename).open('w',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(items[0]));w.writeheader();w.writerows(selected)
corrections=[{**proposals[r['id']],'review_decision':r['decision']} for r in items if r['decision']=='correction_before_approval']
(p/'corrections-before-approval.json').write_text(json.dumps({'state':'unapplied','candidates':corrections},indent=2)+'\n')
print(json.dumps({'groups':doc['summary']['groups'],'verified_grizzlies_duplicate_links':len(links)}))
