from pathlib import Path
import json, datetime

OUT = Path(__file__).parent
rows = {r['id']: r for r in json.loads((OUT / 'authorized-before-event_candidates.json').read_text())}
entries = []
def approve(ident, evidence, notes, changes=None, matched=None):
    row = rows[ident]
    event = {**row['normalized_event'], **(changes or {})}
    entry = {'id': ident, 'title': row['title'], 'group': 'additional-manual-review', 'action': 'approve', 'expected_status': row['status'], 'event': event, 'evidence': evidence, 'notes': notes}
    if matched: entry['matched_event_id'] = matched
    entries.append(entry)
def duplicate(ident, canonical, notes):
    row = rows[ident]
    entries.append({'id': ident, 'title': row['title'], 'group': 'additional-manual-review', 'action': 'duplicate', 'expected_status': row['status'], 'canonical_candidate_id': canonical, 'notes': notes})

approve('9bf8c57e-31b0-4070-a36c-d144e33ea40b', 'https://us.atgtickets.com/events/tom-segura/saroyan-theatre/', 'Official box office confirms February11,2027 8pm show,6pm doors. Retain one concert; the venue aggregator seven-pm copy is the same performance.', {'category': 'comedy', 'doorsTs': '2027-02-12T02:00:00.000Z', 'venueAddress': '730 M Street', 'ticketUrl': 'https://us.atgtickets.com/events/tom-segura/saroyan-theatre/', 'externalUrl': 'https://us.atgtickets.com/events/tom-segura/saroyan-theatre/'})
duplicate('264c400d-d251-41e5-96bf-56ada6a161e1', '9bf8c57e-31b0-4070-a36c-d144e33ea40b', 'Same Tom Segura February11 performance. Official ATG show is8pm; do not publish the weaker seven-pm copy as a separate show.')
ticket = rows['80dd1e53-365f-42cf-abdd-c95a13df623e']['normalized_event']
approve('ab94febd-8cd7-421f-9ca8-7d6bf79763d5', 'https://www.strummersclub.com/shows/', 'Official venue confirms November7 7pm early show, distinct from the approved10pm late show. Merge the matching TicketWeb ticket URL and9–12-dollar ticket-source range.', {key: ticket[key] for key in ['ticketUrl', 'priceMin', 'priceMax']})
duplicate('80dd1e53-365f-42cf-abdd-c95a13df623e', 'ab94febd-8cd7-421f-9ca8-7d6bf79763d5', 'Ticket source for the same7pm early performance; link to the approved official early show and retain the separate10pm late performance.')
approve('07c40c8d-19cd-4d50-a1c0-7be5f1de0e15', 'https://oldtownclovis.org/one-enchanted-evening/', 'Organizer confirms November19,2026 5–8pm in Old Town Clovis. Publish one holiday open house; merge the redundant source listing.', {'externalUrl': 'https://oldtownclovis.org/one-enchanted-evening/'})
duplicate('e9683186-cd9d-4f7a-8ad5-e9da0e9b16c5', '07c40c8d-19cd-4d50-a1c0-7be5f1de0e15', 'Same organizer, venue, date and5–8pm holiday open house as the approved canonical listing.')
approve('43166831-f82b-46fa-84cc-adc564722915', 'https://feverup.com/en/fresno/candlelight', 'Fever confirms Beatles November6 6:15pm; ABBA is a distinct8:30pm concert. Primary Beatles page428200 states60-minute duration and doors60minutes before. Replace stale intermediary ticket URL and31.50-dollar source estimate with the current34.02-dollar starting price, rounded up for display.', {'ticketUrl': 'https://feverup.com/m/428200', 'externalUrl': 'https://feverup.com/m/428200', 'priceMin': 35, 'endTs': '2026-11-07T03:15:00.000Z', 'doorsTs': '2026-11-07T01:15:00.000Z'})
entries[-1]['event'].pop('priceMax', None)
geo = json.loads((OUT / 'river-park-geocode-evidence.json').read_text())['results'][0]['geometry']['location']
for ident, matched in [('520f81a3-f705-42c0-9a91-9b2c2b59c5ff', '41bb2e91-cc63-4285-9325-a265f544fe7a'), ('7f47c0e8-2f5f-4840-8a87-4cde5ee8f66d', None), ('66f9a300-732c-4636-84a8-f4b7ff7e3b7d', None)]:
    event = rows[ident]['normalized_event']
    end = datetime.datetime.fromisoformat(event['startTs'].replace('Z', '+00:00')) + datetime.timedelta(hours=4)
    approve(ident, 'https://www.cffma.com/markets/river-park-farmers-market', 'Primary organizer confirms Tuesday5–9pm,free,year-round at7753N ViaDelRio. Google rooftop geocode verified. Keep one market per date and correct the downtown map error.', {'title': 'River Park Farmers Market', 'category': 'food_drink', 'endTs': end.isoformat(), 'venueName': 'River Park Farmers Market', 'venueAddress': '7753 N Via Del Rio', 'venueCity': 'Fresno', 'venueLat': geo['lat'], 'venueLng': geo['lng'], 'externalUrl': 'https://www.cffma.com/markets/river-park-farmers-market', 'isFree': True, 'priceMin': 0, 'priceMax': 0}, matched)
duplicate('b4098971-da32-4224-8931-73afe337493f', '7f47c0e8-2f5f-4840-8a87-4cde5ee8f66d', 'Same River Park November10 market, alternate punctuation/source listing; retain one date.')
duplicate('7d49cb67-7b52-41c9-a656-072b73dd7cfc', '66f9a300-732c-4636-84a8-f4b7ff7e3b7d', 'Same River Park November17 market, alternate punctuation/source listing; retain one date.')
duplicate('33d69cae-498f-420e-b409-9ecb23c11499', 'c37e2f98-9728-48b1-9e62-923a9423c1e4', 'Same November21 combined Fairgrounds museum open day,10am–4pm. One canonical museum event.')
duplicate('4ee0acdb-d69b-4f33-9652-7f8905111489', 'a7fdc3fd-3743-4a3c-a7a3-ae667372d807', 'Same November21 Vineyard Saturday market; retain the published canonical event with verified noon end instead of this shorter stale copy.')
(OUT / 'authorized-additional-plan.json').write_text(json.dumps({'state': 'reviewed', 'entries': entries}, indent=2) + '\n')
print('Additional approvals', sum(e['action'] == 'approve' for e in entries), 'duplicate links', sum(e['action'] == 'duplicate' for e in entries))
