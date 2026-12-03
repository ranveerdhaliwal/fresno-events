from pathlib import Path
import json, datetime

OUT = Path(__file__).parent
rows = {r['id']: r for r in json.loads((OUT / 'authorized-before-event_candidates.json').read_text())}
events = {r['id']: r for r in json.loads((OUT / 'authorized-before-events.json').read_text())}
corrections = json.loads((OUT / 'corrections-before-approval.json').read_text())['candidates']
plan = []
preserve = {'descriptionText': 'description_text', 'descriptionHtml': 'description_html', 'ticketUrl': 'ticket_url', 'externalUrl': 'external_url', 'endTs': 'end_ts', 'priceMin': 'price_min', 'priceMax': 'price_max', 'seriesId': 'series_id', 'seriesName': 'series_name'}
for item in corrections:
    row = rows[item['id']]
    normalized = dict(row['normalized_event'])
    entry = {'id': row['id'], 'title': row['title'], 'group': 'corrections-102', 'evidence': item['evidence'], 'notes': '; '.join(item['reasons']), 'action': 'approve', 'expected_status': row['status']}
    if row['title'] == "City of Fresno's Civic Academy":
        entry.update(action='hold', notes='Category correction is reasonable, but the venue is a phone number and no specific class address is verified.')
    elif row['id'] == '5d1b7d5f-9d2b-4fc0-bc26-5169db8582c5':
        entry.update(action='hold', notes='Ticket preservation verified. Venue lists 6pm and Ticketmaster lists 7pm; retain published 7pm until doors/show distinction is confirmed.')
    elif row['id'] == '957ad227-48f3-4183-a572-87ba6815e3dc':
        entry.update(action='duplicate', matched_event_id='70557e40-5e0e-4b63-abec-1fdb2940a6d5', notes='Expired Oct24 market is already published under the canonical Vineyard venue; link without republishing the past event.')
    else:
        matched = row['matched_event_id']
        for key, change in item['changes'].items():
            if key == 'matched_event_id': matched = change['proposed']
            elif key != 'status': normalized[key] = change['proposed']
        if row['title'] == 'Vineyard Farmers Market':
            matches = [e for e in events.values() if e['title'].startswith('Vineyard Farmers Market') and datetime.datetime.fromisoformat(e['start_ts']) == datetime.datetime.fromisoformat(normalized['startTs'].replace('Z', '+00:00'))]
            assert len(matches) == 1
            published = matches[0]
            matched = published['id']
            normalized.update(venueName=published['venues']['name'], venueAddress=published['venues']['address'], venueLat=published['venues']['lat'], venueLng=published['venues']['lng'])
            for key, column in [('seriesId', 'series_id'), ('seriesName', 'series_name')]:
                if published[column]: normalized[key] = published[column]
            entry['notes'] += '; update existing market under canonical venue alias, preserving its event ID'
        if matched:
            published = events[matched]
            for key, column in preserve.items():
                if normalized.get(key) in [None, ''] and published.get(column) not in [None, '']:
                    normalized[key] = published[column]
            entry['matched_event_id'] = matched
        if row['id'] == '274586af-2c5d-4cfe-bf89-00d9cd0d20b5':
            normalized['descriptionText'] = 'Deathpact presents FROM DARKNESS, COMES LIGHT: ECLIPSED at Rainbow Ballroom on October 31, 2026 at 8:00 PM.'
            normalized.pop('descriptionHtml', None)
            entry['notes'] += '; replace unrelated old metal-concert boilerplate with verified event facts'
        if row['id'] == 'ffdfffe3-7483-4efc-96e0-e3de63c70627':
            normalized.update(venueName='Fresno County Department of Public Health', venueAddress='1221 Fulton Street', venueCity='Fresno')
        entry['event'] = normalized
    plan.append(entry)
(OUT / 'authorized-corrections-plan.json').write_text(json.dumps({'state': 'reviewed', 'entries': plan}, indent=2) + '\n')
from collections import Counter
print(dict(Counter(r['action'] for r in plan)))
