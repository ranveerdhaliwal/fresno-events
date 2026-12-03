"""Save user review CSV and append reference evidence without losing history."""
from pathlib import Path
from zoneinfo import ZoneInfo
import csv, datetime, json

OUT=Path(__file__).parent
PRIOR=OUT.parent/'2026-11-06-promotion-review'
load=lambda p:json.loads(p.read_text())
rows=load(OUT/'before-event_candidates.json')
reviews={r['id']:r for r in csv.DictReader((PRIOR/'review-candidates.csv').open())}
sources={'api:fresno-library':'Library','api:fresno-state-arts':'Fresno State arts','scrape:fresnophil.org':'Philharmonic'}
pac=ZoneInfo('America/Los_Angeles')
local=lambda v:datetime.datetime.fromisoformat(v.replace('Z','+00:00')).astimezone(pac).isoformat()
selected=sorted((r for r in rows if r['source'] in sources),key=lambda r:(r['source'],r['start_ts'],r['title']))
fields=['id','source','status','previous_recommendation','title','local_start','local_end','venue','address','price_min','price_max','series_id','published_match','event_url','ticket_url','hold_reasons','description']
with (OUT/'new-sources-for-your-review.csv').open('w') as f:
 w=csv.DictWriter(f,fieldnames=fields);w.writeheader()
 for r in selected:
  e=r['normalized_event'];review=reviews.get(r['id'],{})
  w.writerow({'id':r['id'],'source':sources[r['source']],'status':r['status'],'previous_recommendation':review.get('decision'),'title':e['title'],'local_start':local(e['startTs']),'local_end':local(e['endTs']) if e.get('endTs') else '', 'venue':e.get('venueName'),'address':e.get('venueAddress'),'price_min':e.get('priceMin'),'price_max':e.get('priceMax'),'series_id':e.get('seriesId'),'published_match':r.get('matched_event_id'),'event_url':e.get('externalUrl'),'ticket_url':e.get('ticketUrl'),'hold_reasons':review.get('reasons'),'description':e.get('descriptionText')})

# Retain every prior ledger entry verbatim. New evidence is appended as separate
# dated records, so the integration tests and their source identities survive.
path=OUT/'SOURCE_LEDGER.json'
ledger=load(path) if path.exists() else list(load(PRIOR/'SOURCE_LEDGER.json'))
new=[
 {'identity':'../2026-11-06-promotion-review/recommended-plan.json; existing-source-only authorization','date_received':'2026-11-06','intended_use':'Approve recommended existing-source events while reserving all three new sources for the user','verification_status':'tested','local_test_result':'Filtered157 recommended approvals to three exact IDs. Three approvals applied. All174 new-source candidates remain reserved for manual user review.','decision':'adopted','next_action':'Verify final snapshots and provide the new-source review CSV.'},
 {'identity':'https://www.fresnofair.com/directions.aspx','date_received':'2026-11-06','intended_use':'Verify whether2026 annual Fair ended before clearing expired review records','verification_status':'tested','local_test_result':'Official2026 Hours&Directions page listsOctober7–18. All431 held Fair/Fairgrounds records ended beforeNovember6. Exact431 records rejected from review queue with originals and before/after journal retained;published events preserved.','decision':'adopted','next_action':'Verify publication preservation and the remaining pre-approve audit.'},
 {'identity':'https://www.fresnofair.com/p/plan/general-info; November6 recheck','date_received':'2026-11-06','intended_use':'Cross-check the annual Fair date year','verification_status':'reviewed','local_test_result':'Live general-info page now lists2027 datesOctober6–17;search snapshot still showed2026. Used the explicit2026 Hours&Directions page to avoid mixing years.','decision':'deferred','next_action':'Keep2027 planning separate from the2026 expiry cleanup.'}
]
for entry in new:
 if not any(r['identity']==entry['identity'] and r['date_received']==entry['date_received'] for r in ledger):ledger.append(entry)
path.write_text(json.dumps(ledger,indent=2)+'\n')
assert all(entry in ledger for entry in load(PRIOR/'SOURCE_LEDGER.json'))
print('Prepared',len(selected),'new-source review records; preserved all prior reference history and appended Fair evidence.')
