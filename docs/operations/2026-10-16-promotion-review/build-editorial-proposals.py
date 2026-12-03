"""Local review proposals only. No network calls or external mutations."""
from pathlib import Path
import json,re
p=Path(__file__).parent;rows=json.load(open(p/'pre-maintenance-final-event_candidates.json'));plan=[]
for r in rows:
 n=dict(r['normalized_event']);notes=[];delta={}
 if r['status'] in ['pending_review','needs_changes'] and r['source']!='scrape:www.fresnofair.com':
  title=n['title'];cat=n.get('category')
  if 'trivia' in title.lower() and cat=='sports':delta['category']={'before':cat,'proposed':'community'};notes.append('Pub quiz classified as a sporting event')
  if re.search(r"farmer.?s\s+market",title,re.I) and cat=='music':delta['category']={'before':cat,'proposed':'food_drink'};notes.append('Farmers market classified as music')
  if 'civic academy' in title.lower() and cat=='community':delta['category']={'before':cat,'proposed':'education'};notes.append('City government education program')
  if title.rstrip().lower().endswith(' at') and n.get('venueName') and n['venueName'].lower() not in ['fresno','clovis','online']:
   delta['title']={'before':title,'proposed':title.rstrip()+' '+n['venueName']};notes.append('Complete truncated title using its existing venue field')
 if r['id']=='56b66029-a7f2-4ffb-9898-e147322f495e':
  delta['startTs']={'before':n['startTs'],'proposed':'2026-10-25T03:00:00.000Z'};notes.append('Official Tower page: Oct24 8pm show / 7pm doors. Stage as needs_changes only if authorized; do not alter published event.')
 if delta:plan.append({'id':r['id'],'title':n['title'],'current_status':r['status'],'matched_event_id':r['matched_event_id'],'changes':delta,'reasons':notes,'evidence':n.get('externalUrl')})
(p/'editorial-proposals.json').write_text(json.dumps({'state':'unapplied_review_proposals','approval_review':'Automatic approval review rejected direct application: this run is authorized for review, not applying heuristic/editorial corrections.','candidates':plan},indent=2)+'\n')
lines=['# Candidate correction proposals — not applied','','These exact proposals are saved for user review. Applying them was rejected by automatic approval review because the current run authorizes review, not applying editorial corrections. No candidate or published record was changed by this proposal builder.','','| Candidate ID | Current title | Proposed changes |','|---|---|---|']
for r in plan:
 text='; '.join(f'{k}: {v["before"]} → {v["proposed"]}' for k,v in r['changes'].items());lines.append(f'| `{r["id"]}` | {r["title"]} | {text} |')
lines+=['','The [official Christopher Titus ticket page](https://towertheatre.ticketsauce.com/e/christopher-titus-doomed-to-repeat) gives an October24 8pm show with7pm doors. The published record currently uses the7pm header time. Its proposed correction should first enter the changes queue for approval.','']
(p/'EDITORIAL_PROPOSALS.md').write_text('\n'.join(lines));print('Saved',len(plan),'unapplied candidate proposals')
