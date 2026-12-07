import fs from 'node:fs';
import {toNormalizedEvent} from '../../../workers/ingest/src/scrapers/ticketmaster.utils';
import {parseStrummersListingHtml,addStrummersTicketLinks} from '../../../workers/ingest/src/venues/strummers/strummers-listing.utils';
import config from '../../../workers/ingest/src/venues/strummers/venue.config.json';
import {computeUrlKey} from '../../../packages/shared/dist/index.js';
async function main(){
 const out='/home/ranveer/app/fresno-events/docs/operations/2026-10-29-pin-duplicate-cleanup';
 const events=parseStrummersListingHtml(fs.readFileSync(out+'/strummers-shows.html','utf8'),config as never);
 const enriched=addStrummersTicketLinks(events,JSON.parse(fs.readFileSync(out+'/strummers-official-listing.json','utf8')));
 const results=[];
 for(const file of fs.readdirSync(out).filter(f=>f.startsWith('ticketmaster-')&&f.endsWith('.json'))){
  const raw=JSON.parse(fs.readFileSync(out+'/'+file,'utf8')).response;
  const [event]=toNormalizedEvent(raw);
  if(!event)throw Error('Missing normalized source '+file);
  if(raw.dates.access){
   if(event.doorsTs!==raw.dates.access.startDateTime)throw Error('Lost access time');
   const id=new URL(raw.url).pathname.split('/').at(-1);
   const match=enriched.find(e=>e.ticketUrl&&new URL(e.ticketUrl).pathname.split('/').at(-1)===id);
   const cancelled=raw.dates.status.code==='cancelled';
   if(!cancelled&&!match)throw Error('Lost venue ticket identity '+raw.name);
   if(match&&(await computeUrlKey(event))!==(await computeUrlKey(match)))throw Error('Different source performance keys '+raw.name);
   if(cancelled&&!event.title.startsWith('CANCELLED'))throw Error('Lost cancellation');
   results.push({title:raw.name,show:event.startTs,doors:event.doorsTs,cancelled,matchingVenueTicket:!!match});
  }
 }
 fs.writeFileSync(out+'/source-replay.json',JSON.stringify({htmlEvents:events.length,eventsWithTicketIdentity:enriched.filter(e=>e.ticketUrl).length,verified:results},null,2)+'\n');
 console.log(JSON.stringify({htmlEvents:events.length,ticketLinks:enriched.filter(e=>e.ticketUrl).length,verifiedPairs:results.length}));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
