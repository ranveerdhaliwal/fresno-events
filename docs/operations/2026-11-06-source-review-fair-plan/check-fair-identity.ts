import { writeFileSync } from 'node:fs';
import { fresnoFairResponseToEvents, resolveFresnoFairScheduleYear } from '../../../workers/ingest/src/scrapers/fresno-fair-api.utils';
const parse = (times: number[]) => fresnoFairResponseToEvents({d:{Days:[{DateString:'10/18/2026',Times:times.map(Time=>({Items:[{EventID:3325,Name:'Monster Trucks',Time}]}))}]}},{listingUrl:'https://www.fresnofair.com/events',seriesId:'series:bigfresnofair:2026'});
const before=parse([1230,1630]);const added=parse([1230,1630,1930]);
const original=before.find(e=>e.startTs==='2026-10-18T23:30:00.000Z')!;
const refreshed=added.find(e=>e.startTs===original.startTs)!;
const result={test:'Pure parser diagnostic; no network or database writes',original_schedule:before.map(e=>({start:e.startTs,id:e.sourceEventId})),added_later_show:added.map(e=>({start:e.startTs,id:e.sourceEventId})),existing_show_identity_changed:original.sourceEventId!==refreshed.sourceEventId,configured_year_used_in_2027:resolveFresnoFairScheduleYear(new Date('2027-09-01T12:00:00Z'),'series:bigfresnofair:2026')};
writeFileSync(new URL('./fair-diagnostic.json',import.meta.url),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
