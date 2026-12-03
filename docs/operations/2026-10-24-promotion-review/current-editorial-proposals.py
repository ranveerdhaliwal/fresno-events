"""Build review-only corrections from the final snapshot. Never writes externally."""
from pathlib import Path
import json,re
from datetime import datetime,timezone
from zoneinfo import ZoneInfo
p=Path(__file__).parent
rows=json.loads((p/'after-event_candidates.json').read_text())
events={e['id']:e for e in json.loads((p/'after-events.json').read_text())}
loss_file=p/'update-field-loss-review.json'
field_losses={x['id']:x for x in json.loads(loss_file.read_text())} if loss_file.exists() else {}
tz=ZoneInfo('America/Los_Angeles')
plan=[]
for r in rows:
    n=r['normalized_event'];delta={};notes=[]
    if r['status'] in ['pending_review','needs_changes'] and r['source']!='scrape:www.fresnofair.com':
        title=n.get('title','');category=n.get('category')
        if 'trivia' in title.lower() and category=='sports':
            delta['category']={'before':category,'proposed':'community'};notes.append('Pub quiz is not a sporting fixture')
        if re.search(r"farmer.?s\s+market",title,re.I) and category=='music':
            delta['category']={'before':category,'proposed':'food_drink'};notes.append('Market classified as music')
        if 'civic academy' in title.lower() and category=='community':
            delta['category']={'before':category,'proposed':'education'};notes.append('City government education program')
        if title.rstrip().lower().endswith(' at') and n.get('venueName') and n['venueName'].lower() not in ['fresno','clovis','online']:
            delta['title']={'before':title,'proposed':title.rstrip()+' '+n['venueName']};notes.append('Complete truncated title with the existing venue')
        if r['source']=='api:milb' and n.get('seriesId')=='series:milb-grizzlies:2026' and n.get('startTs','').startswith('2027'):
            delta['seriesId']={'before':n['seriesId'],'proposed':'series:milb-grizzlies:2027'}
            delta['seriesName']={'before':n.get('seriesName'),'proposed':'Fresno Grizzlies 2027'}
            notes.append('Correct 2027 games currently assigned to the 2026 season; preserve each individual home game')
        if r['id']=='2c2ab4d7-493e-4961-afb1-b6f094ae523a':
            delta['startTs']={'before':n.get('startTs'),'proposed':'2027-02-18T03:00:00.000Z'}
            delta['doorsTs']={'before':n.get('doorsTs'),'proposed':'2027-02-18T02:00:00.000Z'}
            delta['category']={'before':n.get('category'),'proposed':'music'}
            notes.append('Official Tower page confirms Feb17,2027 6pm doors/7pm show, a fiddle/banjo/folk concert')
        if r['id']=='d59e5089-f197-474b-b1ac-df710183efb3':
            delta['startTs']={'before':n.get('startTs'),'proposed':'2026-11-22T23:00:00.000Z'}
            notes.append('Fresno Philharmonic confirms Sunday Nov22 3pm; Saturday Nov21 remains a separate 7:30pm performance')
        if r['id']=='274586af-2c5d-4cfe-bf89-00d9cd0d20b5':
            delta['matched_event_id']={'before':r.get('matched_event_id'),'proposed':'a50ab1af-2565-48c4-a2ad-d4de18fdd1c8'}
            delta['status']={'before':r['status'],'proposed':'needs_changes'}
            notes.append('Link official Rainbow 8pm Deathpact record as an update to the existing 7pm published event; never publish another copy')
        if r['id'] in field_losses:
            existing=events[r['matched_event_id']]
            mapping={'ticketUrl':'ticket_url','endTs':'end_ts','priceMin':'price_min','priceMax':'price_max','seriesId':'series_id','descriptionText':'description_text'}
            for field in field_losses[r['id']]['fields']:
                delta[field]={'before':n.get(field),'proposed':existing.get(mapping[field])}
            if 'seriesId' in delta and existing.get('series_name'):
                delta['seriesName']={'before':n.get('seriesName'),'proposed':existing['series_name']}
            if 'descriptionText' in delta and existing.get('description_html'):
                delta['descriptionHtml']={'before':n.get('descriptionHtml'),'proposed':existing['description_html']}
            notes.append('Preserve existing published fields omitted or replaced with boilerplate by the refreshed source; verify current pricing before overwriting known prices')
    if r['id']=='56b66029-a7f2-4ffb-9898-e147322f495e' and n.get('startTs')!='2026-10-25T03:00:00.000Z':
        delta['startTs']={'before':n.get('startTs'),'proposed':'2026-10-25T03:00:00.000Z'}
        delta['doorsTs']={'before':n.get('doorsTs'),'proposed':'2026-10-25T02:00:00.000Z'}
        notes.append('Official Tower ticket page explicitly gives Oct24 7pm doors and 8pm show; stage a published correction for review')
    if delta:plan.append({'id':r['id'],'title':n.get('title'),'current_status':r['status'],'matched_event_id':r.get('matched_event_id'),'changes':delta,'reasons':notes,'evidence':n.get('externalUrl')})
(p/'editorial-proposals.json').write_text(json.dumps({'state':'unapplied_review_proposals','candidates':plan},indent=2)+'\n')
lines=['# Corrections to review before approval','','These are proposals only. No candidate or published field was changed by this script.','']
for r in plan:
    fields='; '.join(f'{k}: {v["before"]} → {v["proposed"]}' for k,v in r['changes'].items())
    lines.append(f'- `{r["id"]}` — **{r["title"]}**: {fields}. '+ '; '.join(r['reasons']))
(p/'EDITORIAL_PROPOSALS.md').write_text('\n'.join(lines)+'\n')
print('Saved',len(plan),'current correction proposals; none applied')
