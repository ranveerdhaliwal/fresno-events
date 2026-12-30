# Fresno event sources to review

Fresno State’s public arts programming, Fresno County Public Library branch events, and Fresno Philharmonic were integrated and tested on November 6. They cover screenings, readings, family activities, and concerts beyond the existing sports and ticket feeds. Good Company Players remains a candidate if its box office can supply exact performance dates and times. The initial comparison used the November 4 cloud-dev snapshot; the integration evidence and remaining source candidates are recorded below.

| Source and exact URL | Received | Intended use and evidence | Local check and current decision |
| --- | --- | --- | --- |
| [Fresno State Campus Calendar](https://calendar.fresnostate.edu/) and [university homepage](https://www.fresnostate.edu/) | 2026-10-30 | Public concerts, film, readings, exhibits. The November 4 homepage sample included a public gallery reception, a film screening, a faculty recital, and a reading in its eight upcoming entries. | **Candidate.** Recital already exists in our catalog. Calendar shell omitted event details in the text fetch, so measure a month of accessible public listings and filter out internal and virtual programming. |
| [Fresno State Library public events](https://news.library.fresnostate.edu/public-events/) and [Arts and Humanities calendar](https://cah.fresnostate.edu/calendar.html) | 2026-10-30 | Official schedules for public arts programming. The library page identifies two November exhibits and their exact campus rooms, plus exhibitions already in progress. | **Candidate.** The library page provides readable dates and venues. Treat each exhibit as a series or date range and its reception as a separately timed event. The Arts and Humanities widget was not exposed in the text fetch. |
| [Fresno County Public Library](https://www.fresnolibrary.org/events/), [children’s LibCal view](https://fresnolibrary.libcal.com/calendar?audience=1845%2C1843%2C1846%2C1844&cal=-1&cid=-1&d=0000-00-00&t=d), [adult LibCal view](https://fresnolibrary.libcal.com/calendar?audience=1840%2C1839&cal=-1&cid=-1&d=0000-00-00&t=d) | 2026-10-30 | Public branch programs for children, teens, and adults. The official site links directly to the age filters. | **Candidate.** The LibCal shell loaded. Physical event volume and usable feed access remain unmeasured. Check for a supported export and sample physical branches before estimating coverage. |
| [Fresno Philharmonic](https://fresnophil.org/upcoming-events/), [Elgar concert](https://fresnophil.org/events/elgar-enigma-variations/), [holiday concert](https://fresnophil.org/events/home-for-the-holidays-2026/) | 2026-10-30 | Six named season programs linked from the official upcoming page, with first-party detail pages. | **Adopted November 6.** The working collector returned ten performances. Both actual Elgar dates matched published events and eight other performances entered review. Each showing retains its own identity. |
| [Good Company Players](https://www.gcplayers.com/) and [Roger Rocka’s](https://rogerrockas.com/) | 2026-10-30 | Three productions listed across Roger Rocka’s Dinner Theater and 2nd Space Theatre in the reviewed sample. Each production can have many individual performances. | **Candidate.** Exact performance count unmeasured. The Little Women card linked to a [different SimpleTix show](https://www.simpletix.com/e/good-night-oscar-tickets-215188). Verify title and date against each box-office listing before creating occurrences. |
| [Fresno PARCS public calendar](https://parcsonline.fresno.gov/webtrac/web/search.html?Module=Event&Date=11%2F01%2F2026&BeginDate=11%2F01%2F2026&EndDate=11%2F30%2F2026) | 2026-10-30 | An indexed November calendar showed multiple entries per weekday, including public holiday events and art activities alongside leagues and class sessions. | **Candidate.** Clean date URL did not load in the research tool. Verify a supported public listing and estimate count after dropping ordinary program sessions. |
| [Warnors Center](https://www.warnorscenter.org/) and [example show detail](https://www.warnorscenter.org/all-categories-list-do-not-delete/events/psychedelic-furs) | 2026-10-30 | Official show and doors times for downtown comedy, concerts, and performing arts. | **Reviewed, defer as a discovery source.** All 11 dated homepage listings matched scheduled records by artist/title and Pacific date in the November 4 snapshot. Useful for checking doors, start times, and reschedules. |
| [Fresno Art Museum](https://www.fresnoartmuseum.org/events) | 2026-10-30 | Family days, workshops, lectures, exhibit openings, and performances. | **Candidate, second pass.** Public page exposes program categories. Upcoming performance count remains unmeasured. Sample the dated subpages separately from exhibit hours and private rentals. |
| [Parkway Trust homepage](https://riverparkway.org/) and [official calendar](https://riverparkway.givecloud.co/events) | 2026-10-30 | Outdoor and nature programming. Homepage links to a separately hosted calendar that embeds an Outlook calendar. | **Deferred.** Homepage contains unrelated gambling links. The separate calendar shell did not expose event rows. Verify the organizer’s official public feed before sampling dates. |
| [Fresno City College](https://www.fresnocitycollege.edu/events/) | 2026-10-30 | Potential source for campus theatre and public cultural programming. | **Deferred.** The calendar returned HTTP 403 in the research tool. Look for an official performing arts listing with public access. |
| [Community Alliance calendar](https://fresnoalliance.com/events-calendar/) | 2026-10-30 | Local arts, culture and community programming. | **Deferred.** Publisher says the online calendar is under renovation and points to the print/PDF issue. Revisit when the online listing returns. |

For each selected source, compare a one-month sample with scheduled events and queued candidates. Count distinct local, public occurrences with a confirmed date, time, venue and organizer link. Note duplicate overlap separately and prefer sources that consistently add events in categories the calendar currently misses.

## November 6 integration

The user authorized trials of the three recommended sources. All three are registered in the normal venue workflow. Live preflight returned 145 physical timed library events, 20 public arts events and 10 Philharmonic performances with zero fetch errors. The full collection returned 144 library events after one preflight event’s start had passed. The library collector uses a 30-day window and verified Fresno/Clovis branch addresses. Public arts uses two 30-day windows and excludes online, internal-only, all-day and multi-day ranges. Philharmonic uses a 180-day window and distinct IDs for each performance. Three records correctly matched existing publications: the Briggs recital and both Elgar performances. All 174 collected occurrences have verified map coordinates and distinct provider IDs. The unverified Barn venue remains deferred. Twelve arts records need AI enrichment; two of them also conflict on venue/time. Three library volunteer shifts need an attendance eligibility check. Source evidence, the model-credit interruption and exact test hashes are recorded in [the source ledger](../../operations/2026-11-06-promotion-review/SOURCE_LEDGER.json) and [run report](../../operations/2026-11-06-promotion-review/REPORT.md).

## November 8 publication and Fair coverage

The user authorized the reviewed new-source events and Fair repair. Published 147 new-source occurrences (134 Library, five public arts, eight Philharmonic); seven previously recommended starts had passed. The existing source ledgers above remain historical evidence. This operation also published 26 Fairgrounds occurrences and corrected the existing Bridal Expo, keeping four source conflicts held. The Fair collector now covers an annual season and a separate rolling 180-day Fairgrounds window with stable performance IDs and verified location fallback.

See the [November 8 report](../../operations/2026-11-08-promotion-audit/REPORT.md), [current source ledger](../../operations/2026-11-08-promotion-audit/SOURCE_LEDGER.json), and [new candidates still awaiting review](../../operations/2026-11-08-promotion-audit/NEXT_REVIEW.md). Exact tested source hashes are retained with the report. Gemini prepaid credits remain depleted; VenuNite still supplies accessible pages but its third page returns 403. No bypass or paid access was attempted.

## November 17 Convention Center source check

The [previous calendar](https://events.fresnoconventioncenter.com/) now resolves to the [Events Fresno calendar](https://www.eventsfresno.com/events). On November 17, 2026 the existing parser matched zero listing blocks. A read-only POST to the [first-party calendar service](https://www.eventsfresno.com/services/eventsservice.asmx/GetEventDaysByList) returned 24 dated entries for November 17 through January 15. Some omit showtimes, and the sampled locations arrays were empty. The [November 27 Falcons detail](https://www.eventsfresno.com/events/2026/fresno-falcons33) was also checked. Status is **tested, migration deferred**. Match provider IDs to existing performances and verify buildings and ambiguous showtimes before writing replacement records.

## December 2 occurrence verification

Checked against the December 2, 2026 cloud-dev promotion, repository base `a88e6ed`. The organizer pages are live, unversioned sources. The review packet records the candidate IDs and cloud-dev row versions.

- **Fresno Chaffee Zoo, reviewed and adopted for date verification.** All 20 December candidates matched the venue’s listed days and 5–9 PM hours. [2026 ZooLights](https://fcz.org/zoolights/)
- **Children’s Musical Theaterworks, reviewed and adopted for curtain times.** Ten candidates each specified 7 PM. The box office listed eight performances across six dates. Reject the four nonexistent weekdays and reconcile the remaining six dates, including two additional Saturday matinees. [Matilda box office](https://tickets.cmtworks.com/eventperformances.asp?evt=118)
- **La Comida Guild, reviewed and adopted for occurrence verification.** Only the December 3 evening preview and December 4 day tour are supported. The 28 extra evening occurrences are recommended for rejection. [Organizer ticket listing](https://www.eventbrite.com/e/2026-la-comida-guild-evening-preview-holiday-home-tour-tickets-2002676260606?aff=ebdssbdestsearch&dsrp_sid=5fbb18ee-4ff9-4721-b7df-a2a971727f3d) and [Valley Children’s guild calendar](https://valleychildrens.org/support/guilds/events)
- **Fashion Fair, reviewed and adopted for holiday event verification.** The mall confirms the December 6 Santa Cares session and the spelling of Autism Speaks. Recheck the Sunday Kids Club candidate against the Saturday schedule before approving. [Mall calendar](https://www.fashionfairmall.com/events) and [Santa Cares](https://www.fashionfairmall.com/Events/SantaCares)

## December 2 Convention Center, Eventbrite and VenuNite check

- **Convention Center calendar, tested and adopted locally.** The previous HTML collector expected paragraph cards and returned zero from the replacement site. A 90-day live preflight of the public calendar service returned 37 dated entries. Fourteen have a specific local time and building identified by the venue’s official box-office link. Fourteen more lack a verified building, six lack an explicit time, two duplicate a hockey slot, and one February entry links to a March ticket calendar. The parser reports these separately. The December 12 Falcons time still differs from the tourism listing. Use the existing game ID after organizer confirmation. [Replacement calendar](https://www.eventsfresno.com/events), [calendar service](https://www.eventsfresno.com/services/eventsservice.asmx/GetEventDaysByList), [Selland Arena address](https://us.atgtickets.com/venues/selland-arena/venue-info/) and [tourism time](https://www.visitfresnocounty.org/event/minnesota-northern-lights-at-fresno-falcons/9673/)
- Local preflight used repository base `a88e6ed`. SHA-256 of the inspected calendar response was `75b33dfff61447a0a24b7004e164bad3d9186d32809dcb91eb5bef847f73dbb2`. The parser hash was `450804edec6848a85d574712729a7345a7cc5232dd79ae60b07a2cf9e7f7dacf` and adapter hash was `e4264988865f109d7f7fc227ea348b4ff16af4ea91132ce27e62ea69289f87f3`. API and ingest typechecks passed, as did 550 tests across both packages. New calendar entries were dry-run only.
- **Eventbrite, reviewed.** Fulton 55 lists events through its embedded Eventbrite widget. The December 2 collection logged new Eventbrite-backed candidates, including Metalachi and Disorder Presents Haunt Me. Rainbow and VenuNite also recognize Eventbrite links. The full manual run skips per-venue enrichment and does not invoke the dedicated Eventbrite detail backfill during post-promote. That optional command is `pnpm eventbrite:detail`. No standalone Fresno-wide Eventbrite discovery job was present in this pipeline. [Fulton 55](https://www.fulton55.com/)
- **VenuNite, tested and retained.** The December 2 run persisted 43 accessible records before the third page returned 403. Continue processing accessible pages, report partial coverage, and investigate a zero-record run. [Third page in the run](https://venunite.com/api/events?state=ca&cities=Fresno&sort=date-asc&includeFilters=false&page=3)

## Facebook events pilot proposal, December 2

1. Start with three Fresno organizers who already announce public events on Facebook. Ask each for permission to list its programs and for a public calendar feed, ticketing page, or direct submission of event details. A public Facebook event URL can accompany that submission as an attribution link. Record who supplied the listing and a contact route for corrections or withdrawal.
2. Import organizer-supplied title, venue, Pacific date, doors and start times, ticket link and cancellation status into the candidate queue. Use organizer-supplied or licensed images. Keep the organizer event ID and a separate occurrence for each performance. Exclude attendee, RSVP, private-group and personal-profile data from the intake.
3. Run two manual collection cycles in cloud-dev with chat enrichment and human review. Compare against Ticketmaster, Eventbrite-backed sources and venue feeds using the existing occurrence, series and coordinate checks. Exercise one reschedule and one cancellation. Count unique publishable events, overlaps and records that require organizer follow-up before deciding whether the pilot earns its maintenance cost.
4. **Official API route, reviewed and deferred.** Graph API v27 documents Marketing Partner restrictions for Events on Users and Pages. Meta also describes prior permission for automated collection. Confirm eligibility for the specific app and event edge before any Facebook automation. If eligible, test a single consenting Page with least-privilege tokens, respect rate limits and stop on access revocation. Otherwise continue the organizer-fed pilot. No Meta API credentials, outreach or Facebook collection were used in this review. [Meta Event reference](https://developers.facebook.com/docs/graph-api/reference/event) and [Meta’s automated collection guidance](https://about.fb.com/news/2021/04/how-we-combat-scraping/)

## December 2 follow-up and cloud-dev receipts

All sources below were received or revisited on 2026-12-02. The 14-item preflight above was the baseline. The later runs below used the local worker against cloud-dev.

- **Convention Center and box office — tested and adopted locally.** The venue supplies dates and provider IDs. The official box-office index identifies the building when a unique show card matches. A scheduled show page can supply a missing clock only when it gives one unambiguous start on the requested Pacific date. The December 27 AAA Live Tour page confirmed 7:30 PM at Selland Arena. One detail page was needed for 37 source entries. [Venue calendar](https://www.eventsfresno.com/events), [dated calendar service](https://www.eventsfresno.com/services/eventsservice.asmx/GetEventDaysByList), [Fresno box-office index](https://us.atgtickets.com/whats-on/fresno/) and [AAA Live Tour detail](https://us.atgtickets.com/events/aaa-live-tour/selland-arena/)
- **Minnesota Northern Lights at Fresno Falcons — corrected and verified.** A single-day calendar lookup returned provider ID 83 at 18:05 Pacific on December 12. Corrected cloud-dev event `3228bd58-f06b-4cf1-af58-d2e57408c34e` and its approved candidate `550739bd-b9ce-43be-972e-d9d179513598`. The new venue source occurrence links to that same event. The public detail API returned `2026-12-13T02:05:00+00:00`. The earlier tourism time was 7:05 PM. [Venue game](https://www.eventsfresno.com/events/2026/fresno-falcons3%285%29), [tourism listing](https://www.visitfresnocounty.org/event/minnesota-northern-lights-at-fresno-falcons/9673/) and [public event detail](https://api.whatupfresno.com/events/minnesota-northern-lights-at-fresno-falcons-2026-12-12-1900)
- **Promotion — tested.** `pnpm ingest:promote --source=fresnoconventioncenter --no-enrich` persisted 26 candidates in run `7c61399e-fbe7-42cd-8c32-d7277c8777fb`. Two linked automatically. Review linked ten more to published performances after checking time, building and title or alias. These included Selland Arena versus Selland Arena at Fresno Convention Center, the Saroyan performances listed under the complex, and AAA wrestling under its Ticketmaster title. Replay `c22d5669-c3b2-4305-9b2b-50c404b92f38` returned 26 unchanged and zero errors. Readback showed 12 duplicates with event IDs and 14 awaiting enrichment. The three February 2–4 Jersey Boys performances have separate IDs.
- **Venue exceptions — deferred.** Eight entries lack an unambiguous building, including three Suit Bros dates and two World Ballet Nutcracker dates. The February 11 Falcons listing points to a different ticket month, and two provider IDs claim the same February 6 Minnesota slot. Revisit these when the venue publishes matching performance details. Do not infer a building from the parent complex or treat a monthly ticket link as a performance.
- **Eventbrite API — reviewed and tested without credentials.** Its citywide public search endpoint closed in 2019. Eventbrite documents venue-ID event enumeration and organization event listings with appropriate API access. A known event API request returned HTTP 401 `NO_AUTH`. Next test with an authorized credential and one known Fresno venue ID, recording the count of new verified occurrences. Website terms restrict automated extraction. [API reference](https://www.eventbrite.com/platform/new/api) and [Eventbrite terms §13](https://support.eventbrite.com/hc/en-us/articles/34852909920018-Eventbrite-Terms-of-Service)
- **LGBTQ+ Arts & Crafts Night — tested and staged.** Public ticket discovery found the December 16 listing. The organizer explicitly gives the third Wednesday, 6:30–8:30 PM, at 3034 Tulare St, Fresno. The calendar plugin's encoded hour disagrees with the organizer-written time, so use the latter as corroborated by the ticket listing. No same-slot match was found. Cloud-dev candidate `2f7f317d-59d8-495e-8ced-b0a08538935b` awaits enrichment. The address is recorded and a precise map pin still needs verification. [Organizer event](https://www.lgbtqfresno.com/event/lgbtq-arts-crafts-night/), [organizer calendar](https://www.lgbtqfresno.com/calendar/), [calendar detail index](https://www.lgbtqfresno.com/calendar-all-details/) and [Eventbrite listing](https://www.eventbrite.com/e/lgbtq-arts-crafts-night-tickets-2005158410784)
- **White Christmas Brunch + Textured Tree Workshop — candidate, deferred.** The public ticket listing gives December 5 at Toledo’s. No matching title was found in the queue or published calendar. Locate a venue or organizer listing to corroborate the occurrence before staging. [Eventbrite listing](https://www.eventbrite.com/e/white-christmas-brunch-textured-tree-workshop-tickets-2004810456042)
- **Public Facebook links without outreach — tested.** The Fresno tourism feed exposed Facebook links for Geeks Who Drink Trivia and Reading Between the Wines. Both programs already exist in cloud-dev. The trivia URL repeats across dates, so it cannot identify individual occurrences. Keep checking outward links on existing public sources and verify new leads against their dated calendar. This pilot used no Facebook scraping, login or outreach. [Tourism trivia listing](https://www.visitfresnocounty.org/event/geeks-who-drink-trivia/4836/), [Facebook trivia link](https://www.facebook.com/events/1020501138546122/1020501148546121/), [tourism wine listing](https://www.visitfresnocounty.org/event/reading-between-the-wines/4767/), [Facebook wine link](https://www.facebook.com/events/336405875089693) and [Meta automated collection guidance](https://about.fb.com/news/2021/04/how-we-combat-scraping/)

Tested working tree on base commit `a88e6ed0b360f8d3b18bf61ab3705e0619e5a589`. Ingest typecheck and all 457 ingest tests passed. SHA-256 fingerprints for the tested code and source snapshots follow.

- Venue adapter — `267becb286f934693739881cb874d11c8cbb4fdce67f7dec5605af5f4bf9fda1`
- Dated calendar parser — `238809ee190ded71a7cb12955d7eec9ea1da4b4bc50288660be26acdfac34691`
- Box-office parser — `1f04f860caa8f551061f829996a337d2589b40043c629b1e3c979dc01f1a883c`
- Box-office regression tests — `023e4d868df6bb57ddb6ce3d045009ddcb555fa1106a6a7bef74ecf608736e39`
- Fresno box-office index — `8c2137b022168f4189281e1320fb9d244e58c619f09949730af60158556bfd1a`
- AAA show page — `f21898243e5faaceaa124517e21cdfe7c3fd897e4e497b11329b8f46ea51be64`
- Arts and Crafts organizer page — `8c7885bcf12e50b7941ab89052be097eb574bc0c3cd55109a01336fb429a1d0f`
- Organizer calendar detail index — `5a78b7cb4b1bd350b4c26d446f6f2658592f3920db552a7f9a057d9e4f41aac1`
## December 2 editorial review and Facebook pilot

The 14 remaining Convention Center candidates were checked against cloud-dev and their event sources on December 2, 2026. Twelve were marked ready for approval. The three Jersey Boys performances have individual dates and IDs. The two conflicting source rows were marked as needing changes. The provenance and checks below were received, reviewed and tested on December 2.

- **Ready — official box office and venue calendar.** The December 5 Golden State Royal Weekend candidate covers Saturday only. ATG also sells a separate December 6 performance at 9 AM, which remains a discovery lead. Jersey Boys is February 2–4 at 7:30 PM each night. Pesado and Cardenales play February 5 at 8 PM, Legends of Laughter February 19 at 8 PM, and The Simon & Garfunkel Story February 23 at 7 PM. [Royal Weekend calendar](https://us.atgtickets.com/events/the-golden-state-royal-weekend/selland-arena/calendar/), [Jersey Boys](https://us.atgtickets.com/events/jersey-boys/saroyan-theatre/), [Pesado and Cardenales](https://us.atgtickets.com/events/pesado-and-los-cardenales-de-nuevo-leon/saroyan-theatre/), [Legends of Laughter](https://us.atgtickets.com/events/legends-of-laughter/saroyan-theatre/) and [The Simon & Garfunkel Story](https://us.atgtickets.com/events/the-simon-and-garfunkel-story/saroyan-theatre/)
- **Five hockey games ready, one deferred.** The January 8–9 Stockton games, February 5 Minnesota game and February 12–13 Stockton games agree with the arena and team-schedule coverage. February 28 conflicts at 6:05 PM in the venue source versus 4:05 PM in team-schedule coverage. Seek a performance-specific ticket or team confirmation. [Venue calendar](https://www.eventsfresno.com/events), [Falcons schedule announcement](https://www.fresnofalconshockey.com/news/fresno-falcons-unveil-complete-2026-27-regular-sea) and [dated matchup coverage](https://www.heyfresno.com/fresno-falcons/)
- **Elmo deferred.** The venue candidate says 7:30 PM and the box office gives 6 PM on February 18. A separate candidate already represents 6 PM. An existing public entry is at 10 AM. Check whether it is a separate performance before applying any correction to that record. [Official box office](https://us.atgtickets.com/events/sesame-street-live-elmos-got-moves/saroyan-theatre/)
- **Queer Collective pin adopted.** The address-matched marker in the official contact page is 36.7415479, −119.7791787. Census independently matched the same 3034 Tulare Street address within 31 meters. Applied and read back the organizer pin on Arts & Crafts Night candidate `2f7f317d-59d8-495e-8ced-b0a08538935b`. [Venue contact and map](https://www.queer-collective.org/contact) and [Census address match](https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=3034%20Tulare%20St%2C%20Fresno%2C%20CA%2093721&benchmark=Public_AR_Current&format=json)
- **Facebook discovery tested.** ABC30 published seven Facebook event links. Six were in Mariposa, Visalia or Tulare. Beyond the Barracks Community Snow Day is December 6 from 11 AM to 2 PM at 3355 Barstow Ave, Clovis. ABC30 gives the date, time and address, the park is identified by the local listings and the city map, and cloud-dev had no matching event. Candidate `65e7f61e-1200-46c9-849b-a3a255fdd0d1` is staged for separate review. Public sources supplied these details without Facebook automation. [ABC30 event listing](https://abc30.com/story/list-holiday-2026-events-central-valley/20080683/), [Facebook event](https://www.facebook.com/events/1152995474076252/), [organizer](https://beyondthebarracks.org/), [area listing](https://www.marketlister.com/things-to-do/fresno) and [city park map](https://cityofclovis.com/wp-content/uploads/2018/10/Clovis-Parks-and-Trails-Map-1.pdf)
- **Eventbrite venue API deferred.** Retain known event-detail links and venue feeds. No paid API was enabled and no citywide search or paid model calls were made.

Source snapshot SHA-256 values on repository base `a88e6ed0b360f8d3b18bf61ab3705e0619e5a589` follow.

- `queer-contact.html` — `7f8b145afdfd5b78924aa2577cb2cfd4d004925f88e193fd2a5224271c650120`
- `census.json` — `aad319061adbd744947f0a71a6e7b439055d22fdbe2f6467669cfa8640d02117`
- `holiday.html` — `6b7518fee1e69be692a275903623740465d19eab34be7e46e1ced490419ff8ca`

## December 2 publication and repeating sources

Received and tested December 2, 2026, on repository base `15548eac306bf3840acc4f7c0b84a5cf0a2984e7`. The 14 events in the preceding review were approved. The two previously deferred slots were resolved. All 16 event IDs, statuses and start times were checked against cloud-dev and the public detail API.

- **Falcons calendar adopted.** The team links its DigitalShift iCalendar subscription from its public calendar. The live feed contained 57 entries, including home and away games. Game `g-1309431` is Stockton **at Fresno**, February 28 at 4:05 PM Pacific. Corrected and published the original held candidate. The Convention Center adapter now requires a unique home opponent and Pacific game date in the team feed, preserving venue candidate IDs and holding ambiguities. [Club calendar](https://www.fresnofalconshockey.com/calendar) and [official subscription](https://web.api.digitalshift.ca/events/ical?csid=b2592b77-d22c-480a-882a-dcfcd3bde7ce)
- **Dated box-office offers adopted.** A unique dated ticket button and matching structured showtime can correct a single venue performance. Multiple performances or inconsistent evidence require review. Elmo’s February 18 show is 6 PM at the Saroyan. The former 10 AM event and the 6 PM source row shared VenuNite ID `vu:4629636`. Updated public event `a420ad44-ab60-4f16-a521-6f199e98ad82` and linked the 7:30 source row as a duplicate. The Simon & Garfunkel Story on February 23 has a 7 PM overview, but the dated ticket offer and structured start both specify 7:30 PM. Corrected the already published performance in place. The Convention Center preflight emitted 26 events including all three corrected times. [Elmo ticket page](https://us.atgtickets.com/events/sesame-street-live-elmos-got-moves/saroyan-theatre/) and [Simon & Garfunkel ticket page](https://us.atgtickets.com/events/the-simon-and-garfunkel-story/saroyan-theatre/)
- **LGBTQ Fresno organizer feed adopted.** The organizer’s single-series iCalendar contains the third-Wednesday recurrence, 6:30–8:30 PM Pacific and the verified Queer Collective address. Full manual runs now expand the next 90 days. Live promotion linked December 16 to the approved listing and staged January 20 and February 17 as separate enriched candidates for review. [Organizer](https://www.lgbtqfresno.com/event/lgbtq-arts-crafts-night/) and [series calendar](https://www.lgbtqfresno.com/?method=ical&id=19648)
- **Central California Parent adopted for Clovis Snow Day.** Its repeatable public calendar query returned the December 6 listing inside a seasonal roundup. The adapter checks the Snow Day paragraph, its own date and times and its Clovis park address. The live promotion automatically linked it to the published December 6 event. This adapter specifically covers Snow Day. The organizer homepage’s event section embeds Instagram and its public RSS feed returned only a 2023 welcome post, so both were deferred for automated discovery. [Magazine calendar](https://ccparent.com/calendar/), [tested query](https://ccparent.com/wp-json/tribe/events/v1/events?search=Community%20Snow%20Day&start_date=2026-12-01&end_date=2026-12-31&per_page=50), [December 6 roundup](https://ccparent.com/calendar-event/%f0%9f%8e%84-seasonal-celebrations-6/), [organizer](https://beyondthebarracks.org/) and [organizer RSS](https://beyondthebarracks.org/feed/)
- **Calendar library tested and adopted.** `ical.js` 2.2.1, pinned in the ingest package and lockfile, handles UTC hockey entries and organizer recurrence and exception dates. 461 ingest tests, 34 script tests and the ingest typecheck passed. [Library repository](https://github.com/kewisch/ical.js)
- **Cloud-dev deployed.** Worker `fresno-events-ingest-dev`, version `588ce500-7582-439a-95a1-57f7525bd601`, was verified at 100% traffic with all 15 prior bindings preserved. Public health reported dev and 17 enabled venue modules. Bundle SHA-256 `654b1dbce1e0d38266bf051ffd6609c91a8c99c0170e1ee943981e1009a2f7df`. [Hosted health](https://fresno-events-ingest-dev.mythlegendx.workers.dev/health)

Verified source snapshot SHA-256 values follow.

- `falcons.ics` — `cd4ca72dc6388180efcbc07850fde44f396020c8cbd813cfc468239c10ed7382`
- `crafts.ics` — `d406cada7b39746867245f8ab5f88d7b5f38e6a68912b84a2ef486b9c9e0d8f2`
- `snow.json` — `dcde0619a5dc11e9582cc5abb3fbec1c0ceda4e83d01c6829a8d197e93e6066d`
- `btb-feed.xml` — `433f29f40d5079f4969353f76c2326ef1ec00a6adb39ac353aa2a794ca2cd2c0`
- `elmo.html` — `8db0abaea0eb3322d0435dee0882e6c09faa7e0612ea74621df9232a302091ca`
- `simon.html` — `42c83d95985b27d0ce8459cc8e5611bc2c91a646bac58dd3caa8b5e4b6dbadef`

## December 14, 2026 · HeyFresno public frontend comparison

Received https://heyfresno.com/ on December 14, 2026 to assess whether the public interface reuses What Up Fresno code. **Reviewed and tested** on December 14 against local revision `451f07f29e95896fef4311e29ddabf5b8d4010e3` and the deployed What Up Fresno frontend. **Decision** — no distinctive evidence of application code reuse in the sample. Private server implementations and the origin of visual design choices remain unverified.

Five HeyFresno pages exposed Astro 4.16.19 and a separate event feed. Local checks covered file hashes, CSS variables, string literals, map marker markup, and normalized JavaScript sequences against the deployed bundle and 284 local TypeScript and TSX files. Excluding their separate Leaflet modules from the sequence comparison, 50-token matches only reflected repeated object entries. The sites share Alfa Slab One and Leaflet clustering. Their marker implementations, themes, and event identifiers differ. The 409-entry feed contained no reference to our domain. Comparing descriptions with the December 12 publication snapshot yielded one shared 12-word span listing ALOK’s book titles. No server-side access was used.

<details>
<summary>Public comparison sources and tested SHA-256 hashes</summary>

- https://heyfresno.com/ — `9caa03f71e63052c1528801e1893af9d0016835f1c7261d0b7f1bdd5e20e233c`
- https://heyfresno.com/events/ — `bbe9b77d6a7ef92a95fa1e83e166f35a86cc9475789d6863e088caa37d8bfa67`
- https://heyfresno.com/map/ — `926f38f414efc546b02d2adcc2097cf020bd7cf3565b781e8dfe24770c2092e2`
- https://heyfresno.com/events/2026-12-21-world-ballet-company-the-nutcracker-william-saroyan-theatre/ — `44a34fe090665426954aa1f2f586374da504be1b4d030e2e59a817fa537de56e`
- https://heyfresno.com/about/ — `f1e55dabee22714d94752605cee86c6ff13ab2dbd660d093b27906f19fbbdac8`
- https://heyfresno.com/_astro/breweries.BI2fWHnF.css — `1314200d3cbcc662a5559f03c2e08be80893da1d293cf4b1ef2c9a1cc1d56a33`
- https://heyfresno.com/_astro/hoisted.DDLi3rrM.js — `d8482aaad72cd6ee52a53249757f84b71e6ddb9c4ae46209f8f780d23c4846d7`
- https://heyfresno.com/_astro/hoisted.DVyW67Yh.js — `6631dc0e4bf9f2409b2150c47d34fbc5064ff1a06d4fc4fe05da7f35f75cd258`
- https://heyfresno.com/_astro/hoisted.DlVoxDQg.js — `87cb02f4656e0ad3af23d3622f54ed9fd6f8e1cdcbcd9740f541b76cf3c3bd19`
- https://heyfresno.com/_astro/hoisted.DqClAuEq.js — `42296d8002ba8fde77d2b62ea576d2a10c18bd1bbc995383d4bb75aaae8a9716`
- https://heyfresno.com/_astro/hoisted.zB2OdRBa.js — `dff210369043ef230a759a265767d30c6dd1745731f48ee3f93a0a7e1591207e`
- https://heyfresno.com/_astro/leaflet.Dgihpmma.css — `7e14f0f44c4713eb7519182d93575f59139200ca781397a493a11f1dff0ce5e1`
- https://heyfresno.com/_astro/map.DR7LifIj.css — `b2da4662c5457da88096feeb8d10fd2f27c3f7d22af33e6121d32c36593841cb`
- https://heyfresno.com/_astro/page.DCTgdEH6.js — `38cd970fb7b7f0096de6db7e5ae945d3f5c7c134c11ec85e5c6bf4f7a364e905`
- https://heyfresno.com/favicon.svg — `ddf5a3741719ead617d8463324b835f5fd7af74efd8c3c795187cf84682e0631`
- https://heyfresno.com/scripts/hf-area.a7d2c171.js — `a7d2c171eb5b20279b89cffdb20a8e5fb5a708e92b5ef3793c6678bfba2efa94`
- https://heyfresno.com/scripts/hf-cap.b4547ee6.js — `b4547ee6b9f23e78abd5945245d1bb38b8da737b29407fe21f82f80e190a4013`
- https://heyfresno.com/scripts/hf-hidden.6f0a5b7d.js — `6f0a5b7d55859ed52d0261f6eb24b5e2474542229835b2b8bcbb0833ce311727`
- https://heyfresno.com/scripts/hf-live.9c23785f.js — `9c23785ffea95b72dfecf0e502941f38c539e0f1b0883fb838b10e2babadc2dc`
- https://heyfresno.com/scripts/hf-order.5d5d148e.js — `5d5d148e31eafcb2570121c3245d32633fd68ec659a663cac00063fe3f454f76`
- https://heyfresno.com/scripts/hf-search.156aab0f.js — `156aab0fc9cdd719848277b8d6e81b25efb50cb0213605fbe94bed94a64c4ffc`
- https://heyfresno.com/scripts/hf-views.26258f0d.js — `26258f0dfd274024c5217f9f25436937700a41fb6040d2a811cab4aa13f515bb`
- https://heyfresno.com/scripts/hf-weather-nudge.8faa0612.js — `8faa0612aec618a89be07dcf5ccc84cd38c0a94f4aeec04cd32bbb174d57770e`
- https://heyfresno.com/_astro/event-pin.DfHnjI8J.js — `cdc041c44a60691994c116a5e7c9e63ab6529ae9484bb5b25f763c6fbdd9e791`
- https://heyfresno.com/_astro/leaflet-src.CKS_39_u.js — `11bdd059a9cb38f88db4bb33ae1447e8253e48f15164e7e5d3d97fb97a41cdf7`
- https://heyfresno.com/_astro/leaflet.B1wRyRfC.js — `3399f8eb083bd4c8bd0f1ee7e1b4e4642f119f7edfc7e5ca09a7ff7fa4873a70`
- https://heyfresno.com/_astro/leaflet.markercluster-src.C6nYp5jn.js — `bba973548d3553f97d1f0e507c7501b37a81919a23b66c9b98781cf6bf7baab6`
- https://heyfresno.com/_astro/map-google.CemeASf3.js — `fd321b511eaf6d9a259ab8e275b786d8cb74a487a727ee7ae4b5e80880de7dd7`
- https://heyfresno.com/_astro/weather-feed.DsBJ2XHq.js — `1bb7d47960eeefd33107039b4c240c639ccd16bbc92874d920c246488fb0b137`
- https://whatupfresno.com/ — `37aff6b32378970946b8bb1dc193c24d8c4df586977f071d17fe5ce6e85a979e`
- https://whatupfresno.com/calendar — `37aff6b32378970946b8bb1dc193c24d8c4df586977f071d17fe5ce6e85a979e`
- https://whatupfresno.com/map — `37aff6b32378970946b8bb1dc193c24d8c4df586977f071d17fe5ce6e85a979e`
- https://whatupfresno.com/assets/index-B18JKLc-.css — `7673bca3a992b8a4d2a9e881eacc0cd6db7db8e64030cf490f97644aa474d4ca`
- https://whatupfresno.com/assets/index-CCNlOz8v.js — `3ad5f1e098a5f3d85a1bb07dea93d0b42255275c963cc2839701f030339da933`
- https://whatupfresno.com/brand/nav-mark.svg — `50473e26c32dcaec6fdd33871ad3b81980cd561aca1cd4ccb6045ff5a9e3b21a`
- https://whatupfresno.com/registerSW.js — `9742073ef7fc795e7673d98f272992843298426a0ffd8cb3507784df5143608b`
- https://heyfresno.com/events.json — `97cef1b521c6f8b6b46e1beaab8bd08be4815db29d8037aef6c557584c099d62`

</details>

## December 14, 2026 discovery research

Received https://heyfresno.com/ on December 14, 2026 as a reference for [event discovery planning](../../EVENT_DISCOVERY_PLAN.md). Reviewed linked public pages on December 14 and compared them to the local web, API and shared packages at revision `451f07f29e95896fef4311e29ddabf5b8d4010e3`. Feature ideas are candidates. The plan proposes implementation and acceptance tests. No traffic or conversion claims were tested.

| Reference | Use and verification | Local result and decision |
|---|---|---|
| https://heyfresno.com/events/ · https://heyfresno.com/this-weekend/ · https://heyfresno.com/map/ | Reviewed date, area, price, view and daily grouping controls | Tested our shared weekend resolver and API limits. Prioritize a complete Friday–Sunday view. |
| https://heyfresno.com/free/ · https://heyfresno.com/tower-district/ | Reviewed price and neighborhood destinations | Tested 302 scheduled occurrences and 70 venues. Candidate after admission and area review. |
| https://heyfresno.com/guide/christmas/ · https://heyfresno.com/events/2026-11-19-zoolights-at-fresno-chaffee-zoo/ | Reviewed seasonal guidance, dates and calendar export | Compared our series model and detail controls. Candidate for the weekend and guide releases. |
| https://heyfresno.com/submit/ · https://heyfresno.com/newsletter/ | Reviewed public intake and opt-in pages | Compared our review and saved routes. Deferred sending and submission tests. |
| https://heyfresno.com/events.json · https://oldtownclovis.org/events/ · https://runsignup.com/Race/CA/Clovis/ClovisRudolphRun · https://www.valleyhistory.org/christmas-at-kearney | Reviewed organizer dates independently of comparison feed | No matching title in the dated publication or candidate checks. Candidate source trials pending venue and URL matching. |
| https://developers.google.com/search/docs/appearance/structured-data/event · https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics | Reviewed rendering and event markup guidance | Initial HTML tested on https://whatupfresno.com/ and https://whatupfresno.com/event/fresno-live-nativity-2026-12-14-1800 and https://whatupfresno.com/venue/christmas-tree-lane-entrance. All matched the previously recorded root hash. Pilot first-response HTML. |
| https://api.whatupfresno.com/events · https://api.whatupfresno.com/events/sections · https://api.whatupfresno.com/events/calendar?year=2026&month=12 · https://api.whatupfresno.com/sitemap.xml | Tested December 14 through January 10 day windows in Pacific time, limit 100. Compared one weekly window and weekend section to individual days. | 121 weekly starts, 50 in public batch, 100 counted by weekly section, 55 Friday–Sunday. Prioritize pagination and date agreement. |

The December 14 combined API sample including homepage, search and sitemap responses had SHA-256 aed9e15e59a8198daa389f102a976c102563fce7a7c389f6d2710362260ab1e7. The earlier frontend comparison records exact page and feed hashes. Live results change over time.

## December 14, 2026 HeyFresno feed audit

Received https://heyfresno.com/ on December 14, 2026. Reviewed https://heyfresno.com/terms/ for the publisher’s machine-readable feed guidance. Tested public GET responses and compared them to cloud-dev records using project revision 451f07f29e95896fef4311e29ddabf5b8d4010e3. [Research and methods](../HEYFRESNO_FEED_AUDIT.md) and the local comparison ledger record the exact listing and organizer URLs, source evaluations, local match results and decisions as of that date. Organizer links are candidates unless independently confirmed in the report. Public event facts are recommended for a read-only trial. App and ingestion implementation deferred.

- https://heyfresno.com/events.json · tested HTTP 200, 409 records, comparison candidate · SHA-256 97cef1b521c6f8b6b46e1beaab8bd08be4815db29d8037aef6c557584c099d62
- https://heyfresno.com/feed.xml · tested HTTP 200, 60 items, deferred · SHA-256 3ba294528524f936ab45211e4dfc5f2f9c807f63f5d6483b780aedf1db96d291
- https://heyfresno.com/calendar.ics · tested HTTP 200, 201 events, export reference · SHA-256 1e05bef52988c49923737e6f9a078fbc98e761636d54b9920eaf88035da62419
- Cloud-dev publication scope · tested 644 records including three excluded statuses · SHA-256 effe2855f10493123f82842db0c43e4f11c26f5eb437e10c02458a2f5f624329
- Cloud-dev review scope · tested 1,075 candidate rows · SHA-256 84995f1539d82170a9c72d75b78b8ece075cd6fd2f0c944bd78e724fb8895ae6

The report links the primary sources checked for the February reschedule and conflicting times. The local CSV includes exact HeyFresno IDs and outbound URLs. Direct organizer checks also surfaced ten dated Summer Fox and Gazebo Gardens sessions beyond the comparison. Recheck details before proposing changes.

### December 14, 2026 · Publication and discovery implementation

Received and reviewed the following December 14 organizer sources for event timing and pin reconciliation. [Decision receipt](../../operations/2026-12-14-discovery/receipt.json) records the exact organizer URL, feed ID and published ID for each occurrence, plus seven deferred leads with specific next checks. The local comparison ledger retains the listing URLs and initial decisions. These are point-in-time checks.

| References | Intended use and status | Local test and decision |
|---|---|---|
| https://warnorscenter.org/all-categories-list-do-not-delete/events/tig-notaro · https://whatupfresno.com/event/tig-notaro-out-of-nowhere-2026-11-14-1930 | Reviewed reschedule, Ticketmaster identity in receipt | Tested existing slug and single scheduled record. Adopted February 5, 2027 at 7:30 PM Pacific. |
| https://gazebogardens1922.com/beer-garden/ · https://gazebogardens1922.com/about-us/ | Reviewed performance hours and venue | Tested four published dates. Adopted for these shows. |
| https://rogerrockas.com/shows/categories/roger-rockas/shrek-the-musical/ · https://rogerrockas.com/home/secondspace/ · https://www.gcplayers.com/see-a-show/little-women | Reviewed show times separately from dinner and theater location | Tested three published performances. Adopted. |
| https://www.ticketor.com/fresnomonsters/Event/ontario-jr-reign-vs-fresno-monsters-366240 · https://www.gatewayicecenter.com/about/contact-us/27148 | Reviewed second game and Gateway Ice Center address | Tested both game times and pin. Adopted. |
| https://oldtownclovis.org/holidays/ | Reviewed carriage schedule and Shop Late hours | Adopted three separate rides. Deferred Shop Late pending a start time. |
| https://heyfresno.com/events.json | Reviewed machine-readable discovery source. Same SHA-256 as above, ETag "a5e1de48b0a1094b529ac1dd84974d4b". | Tested read-only comparison twice against cloud dev, including moved dates and prior holds. Adopted for review only. No automatic changes or media ingestion. |

Cloud-dev readback verified 25 distinct scheduled IDs from 21 reviewed leads, candidate approvals, Pacific instants and pin values. Pre-approve audit returned zero errors and warnings. None of these IDs appeared in the separate duplicate, pin or series findings. The wider quality report still needs normal editorial triage. Baseline revision 451f07f29e95896fef4311e29ddabf5b8d4010e3. Advisory reports record the feed hash and fetch time. Run scripts/discovery-coverage.test.mjs with the Node test runner when updating the comparison.

### December 14, 2026 · Guide pilot

- https://fcz.org/zoolights/ and https://www.christmastreelane.com/?page_id=2539 · reviewed organizer references for entry, ticket availability and traffic restrictions. Reused the December promotion checks and tested against the published schedule. Adopted as links on the 2026 guide only. Recheck before the next season.
- December 14 venue review · tested 30 address and coordinate records from cloud dev for Tower District, Downtown Fresno, Clovis and Old Town Clovis against the [review list](../../../apps/web/src/lib/reviewed-areas.json). Adopted as a conservative initial list, with no extrapolation to unreviewed addresses. Follow up on missing pins and branches.

## December 26, 2026 · Public discovery and source replay

Received again for comparison on 2026-12-26. [Review](../2026-12-26-discovery-review.md) and [source worksheet](../Fresno-2026-12-26-leads.csv) are part of this ledger. Every worksheet URL was observed on that date. Each row records the program, evidence, current disposition and next local check. CSV SHA-256 c199a7630d28fe298079f8c60691d6ce6b46c5a2b77ca26fdee70fc5c0ec2333. These are research candidates only. No scheduling, promotion or publication.

- https://github.com/ranveerdhaliwal/fresno-events/pull/27 · reviewed against the prior merge receipt 2b8872670f44a37a6a76c10a47f896f3d41fa5ab. WSL HEAD 5316b6d3ee1a3cfd846efb94d2c1e21c9f6bf4b8, tree f0b64be4195483e386c0234d9979c79ec0d852b4, with existing working changes. Tested the live https://whatupfresno.com/assets/index-CLB2fXjr.js SHA-256 9d0e909b11e8de2871710e25be1823c64d84617cd04904f84c0541f345469b16 consistent with the earlier deployed asset.
- https://whatupfresno.com/ · reviewed and tested in isolated Chromium 149.0.7827.55, Pacific time. https://whatupfresno.com/this-weekend redirected to https://whatupfresno.com/?scope=weekend#upcoming and https://whatupfresno.com/?friday=2026-12-25&view=map&scope=weekend rendered 20 pins. https://whatupfresno.com/saved persisted a local save. https://whatupfresno.com/free and https://whatupfresno.com/guide/lights have social titles. https://whatupfresno.com/event/zoolights-2026-12-26-1700 has structured markup. https://whatupfresno.com/calendar?year=2026&month=12 and https://whatupfresno.com/calendar?year=2027&month=1 reproduce erroneous empty adjacent days. Candidate fix in the report.
- https://heyfresno.com/ · reviewed for planning UX together with https://heyfresno.com/this-weekend/ and https://heyfresno.com/events/ and https://heyfresno.com/guide/christmas/ in the same browser. https://heyfresno.com/events.json · tested for comparison only, SHA-256 d14f1c61aa7fd1bcf98e2001b041c733256729dd3b8034018b900cdd60bd6e66. Of 357 records, 56 in the four-week local window. Adopted as leads only.
- https://api.whatupfresno.com/events?limit=50&from=2026-12-26T08%3A00%3A00.000Z&until=2027-01-23T07%3A59%3A59.999Z · tested with cursors omitted, 50, 100 and 150. Stored combined array SHA-256 514cada16fc71a5d6b451ceeca0b0e52c6093b6baa09e9625e965d72bf5c6093. https://api.whatupfresno.com/events?limit=50&ongoing=true&from=2026-12-26T08%3A00%3A00.000Z&until=2027-01-23T07%3A59%3A59.999Z · same 191 records, 188 Fresno or Clovis. Adopted as the public baseline.
- https://www.fresnolibrary.org/events/ · reviewed. https://fresnolibrary.libcal.com/calendar/ could not be verified by the web reader. Tested the public list using the repository library parser on Node 24.15.0 and tsx 4.22.4, filtering Jan 14–22 Pacific. 38 unique local IDs, zero public URL overlaps. Individual landing pages were not validated by this replay. Candidate list SHA-256 ca3b21f4206e1e7ace901d6baabf1c557e26ce3ed059f189f98389d677989941.
  - https://fresnolibrary.libcal.com/ajax/calendar/list?c=-1&date=0000-00-00&perpage=100&page=1&audience=&cats=&camps=&inc=0 · SHA-256 95687742f04def2b86c9708be081f4c7e79d79d70ace4db61fb2b77b0b49c7b4
  - https://fresnolibrary.libcal.com/ajax/calendar/list?c=-1&date=0000-00-00&perpage=100&page=2&audience=&cats=&camps=&inc=0 · SHA-256 4b595710e493fbd7f71000c8bb62f080ec69fe6264ec01e30f484897dd53eae4
  - https://fresnolibrary.libcal.com/ajax/calendar/list?c=-1&date=0000-00-00&perpage=100&page=3&audience=&cats=&camps=&inc=0 · SHA-256 c024c26b66f2bac839d3488ffae95671b4d98478e43e369d8507e702d8611744
- https://www.visitfresnocounty.org/events/ and https://www.visitfresnocounty.org/events/calendar-of-events/ · reviewed and tested via repository Visit Fresno reader in isolation with a Dec 26 noon Pacific reference time. 280 normalized records, 67 in the local Jan 14–22 subset. Selected factual fields SHA-256 879652a89d58f11cf848762833dcdc00dee5d323496e5ade5c44ead8622d90e7. Review organizer evidence and prior decisions. No direct imports.
- Organizer links and exact dispositions are in the worksheet. Reviewed venue, ticket and organizer pages for dated evidence, ranges or ambiguous times. https://www.gcplayers.com/see-a-show/ confirms the production range for Les Misérables beyond the generic link. https://www.standardfresno.com/nye also failed web verification. No new adapters were installed or tested. Organizer leads remain candidates for manual review.

## December 26, 2026 · Coverage branch and manual run

Received or rechecked 2026-12-26. Local tests, source results and decisions (local file `docs/operations/2026-12-26-coverage/REPORT.md`) and candidate evidence ledger (local file `docs/operations/2026-12-26-coverage/fresno-review-2026-12-26.csv`) extend this record. Each row has a factual URL or upstream ID, intended event, verification disposition, next check and local test against cloud-dev. “Add” is a recommendation. Snapshot versions are in the packet. The following checks were made on the local branch based on 2b8872670f44a37a6a76c10a47f896f3d41fa5ab. See the tested file hashes (local file `docs/operations/2026-12-26-coverage/checksums.txt`).

- https://summerfoxbrewing.com/calendar/public-calendar/ · reviewed, tested and adopted for branch-specific times. Four upcoming rows. Source HTML SHA-256 3bc8cb5ab704bebdc80f0109018f12a5f00307fefd5f717c6e958689bcb315cf.
- https://www.elbowroomfresno.com/events · reviewed, tested and adopted. Three results, one new dinner. HTML SHA-256 a994af8f1b6b3909f37b769777eb761cb0bc7ce3bcb62b2595f643c5dda6bdd5.
- https://www.gcplayers.com/see-a-show/ · reviewed, tested and adopted for explicit opening times only. Three results. Private Lives requires clarification due to conflicting dates. HTML SHA-256 bfffa61a609df369a7ef09298f31549c8cfea2c6394ce747fee6b3f4bb49ebf0.
- https://www.fresnoartmuseum.org/exhibitions/current-exhibitions · tested for ranges in the coverage report only. Confirm hours. HTML SHA-256 f187c888532da369476d0e99034f2e703169d2cab759b3406b05d4abeda78818.
- https://rogerrockas.com/shows/categories/roger-rockas/shrek-the-musical/ · reviewed, confirmed Dec 26, 27 and 31 booking slots locally and via web. Adopted as evidence for dinner seating only. SHA-256 48c0d3186563e83e0590fea448902f69b155e74663f5edec73e9d1884e2bf98d.
- https://heyfresno.com/events.json · tested against the public API and manual queue, comparison only. https://api.whatupfresno.com/events · tested through 45 days with cursor paging. The 28-day published window contains 188 local starts. https://www.visitfresnocounty.org/events/ and https://fresnolibrary.libcal.com/calendar · tested 45-day readers, 416 and 130 normalized venue results respectively. https://venunite.com/api/events?state=ca&cities=Fresno&sort=date-asc&includeFilters=false&page=3 · 403 during manual run. Keep available pages, defer further requests until a future run.
- https://gobulldogs.com/sports/mens-basketball/schedule · reviewed Gonzaga 8 PM and Colorado State TBA. Applied to review recommendations. https://www.cffma.com/markets/river-park-farmers-market · organizer lists Dec 29 closed. Rejection recommended.
- https://www.eventbrite.com/o/clovis-comedy-scene-8298575223 and https://www.eventbrite.com/e/just-the-tips-tuesday-comedy-show-headlining-jeremiah-loyd-open-mic-tickets-2007910266659?aff=ebdsoporgprofile · conflicting venue and year. Held in cloud dev. https://www.eventbrite.com/e/just-the-tips-comedy-headlining-national-touring-comedians-open-mic-tickets-1982162366998?aff=ebdsoporgprofile · series postponed. The published https://www.eventbrite.com/e/just-the-tips-comedy-headlining-national-touring-comedians-open-mic-tickets-1982163069098 could not be checked directly. Confirm specific performance before changing. https://www.eventbrite.com/e/dave-busters-new-years-eve-celebration-comedy-show-eat-play-toast-tickets-2007783632894?aff=ebdsoporgprofile · organizer lists 9 PM, direct page inaccessible, hold. https://www.eventbrite.com/e/nye-comedy-show-diciccos-old-town-clovis-tickets-2004456625726?aff=ebdsoporgprofile · confirmed 9:30 PM.
- https://www.eventbrite.com/e/2027-nye-celebration-tickets-2005643416449?aff=ebdssbpointsofinterest and https://www.eventbrite.com/e/hib-hib-hmong-after-dark-tickets-2005597434917?aff=ebdssbdestsearch · ticket listings reviewed, cleaned links recorded with six other evidence links in the packet. https://standardfresno.com/nye was inaccessible to the web reader. https://feverup.com/m/175903 and https://feverup.com/m/250762 · dates compared to January 15 tourism slots, two programs retained.
- https://help.bandsintown.com/en/articles/3652392-can-i-follow-venues-or-festivals · reviewed venue following, local variant tested and adopted on branch. https://www.eventbrite.com/consumer/eventbrite-app/ · reviewed discovery patterns, rule-based plans tested on branch, friend voting deferred. https://support.dice.fm/article/764-mio-ticketing-terms-and-conditions-us · reviewed waiting list capabilities, deferred pending official inventory. No seller integration tested.
- Coverage report SHA-256 0b45f255dc1b3cab54fbe244167e6fd1f2e0954e4abe11934c2034843cf49fe5 and final audit SHA-256 8d1fbda7d7c934b8fe63d10d0e9d6187dc68fd84f8d1eb094e90f34104286a88. Raw private reports remain local.

## December 26, 2026 · Around Town and social discovery

The [field notes and public example URLs](../2026-12-26-around-town/README.md), [15-row event evidence ledger](../2026-12-26-around-town/leads.csv) and [draft edition with city sources](../2026-12-26-around-town/around-town.html) are part of this ledger. Received or first reviewed 2026-12-26 for all entries below and their linked examples. No source enabled, content posted or data promoted.

| Reference | Claim and verification | Local result and decision |
| --- | --- | --- |
| User-supplied https://www.instagram.com/fresnouncensored/?hl=en | Reviewed for editorial mix and event leads. Logged-out Chromium displayed five linked examples, including two event promotions. The web search reader could not open the profile. | Tested the visible sample against organizer pages. Candidate for manual discovery only. https://linktr.ee/FresnoUncensored points elsewhere and is rejected as identity evidence. |
| Instagram permalinks in field notes, https://www.facebook.com/DowntownFresno/ and https://srt.facebook.com/help/instagram/581066165581870/ | Reviewed example captions and indexed terms. Facebook login limited post visibility. | Public examples tested once. Defer automated social collection. Follow public organizer links and submitted tips. |
| https://www.fresnoartscouncil.org/arts-calendar and individual links in the sheet and notes | Tested calendar HTML locally. 58 cards, 11 starts Dec 26–Jan 22, four matches, one out of area, six candidates. | Candidate for first adapter. Confirm individual dates, city, artist spelling and ticket links. |
| https://www.mezcalloungefresno.com/calendar and https://www.clubencorefresno.com/ | Reviewed venue calendars and individual event URLs in the sheet. Two January Mezcal pages tested locally with offset-aware structured times. | Four timed candidates across both venues. Confirm availability, age and overnight dates. |
| https://www.thebigfresnocardshowllc.com/ and https://www.eventbrite.com/e/the-big-fresno-card-show-fresno-fairgrounds-january-16th-2027-tickets-2007799608678 | Organizer confirms five stops. Ticket page inaccessible to web reader. | Tested date comparison. Candidate announcement only. Verify public hours and age 12 pricing. |
| https://carlosfromfresno.com/ and https://fresnoland.org/food-newsletter/ | Reviewed editorial examples on the web. No ingestion tested. | Candidate formats for first looks and regular city coverage. |
| https://www.fresno.gov/fb/ and https://www.fresno.gov/publicutilities/trash-disposal-recycling/what-goes-where-green-gray-blue/ and https://www.fresno.gov/wp-content/uploads/2025/11/2512December-Insert_web-10w1151.pdf#page=1 | Reviewed public links and live Christmas tree rules. Prior season insert used only for sorting details consistent with the current guide. | Adopted for local draft. No pickup dates inferred. |
| https://heyfresno.com/ | Previously supplied comparison site. Reused the Dec 26 comparison export. | Tested against 357 saved entries and local scheduled and review snapshots. No clear match for 15 leads. Repeat before promotion. |

Local test base 2b8872670f44a37a6a76c10a47f896f3d41fa5ab on codex/fresno-coverage-1226 with existing working changes. Chromium headless shell build 1228, Node 24.15.0. Edition rendered at 375 and 1280 CSS pixels, three stories and five HTTPS anchors without horizontal overflow. SHA-256 of local evidence and outputs follows. Raw snapshots and social logs remain outside git.

    43c36b22f3640c338f8efa5ef22d58933ffcd3668356ff0ca6ea5afc4497974f  handle.log
    c94aed1a67b1175f6d7bee7c0ce6f5a2c94b81a5dd2298f70c964693ac6f6e46  examples.log
    6e50c46b49731442ac252eb7e474813e90a2ce91bcbb03fcb2e4b835412c0ef0  captions.log
    3b6081fc178a54e3dad327313e269077892ce0239600a8a19edd0b6dfab3cd1b  fac.html
    d101cf272aa14b62b1ce469ca364cbe7264b7a94e345ef851c0070d4be60b1d6  pubs.json
    efb1c5897211660ef2037c3ec6b790cb1d6868309b25747d067949af5cfb8c34  last.json
    8d1fbda7d7c934b8fe63d10d0e9d6187dc68fd84f8d1eb094e90f34104286a88  last-audit.json
    314ba600aaa5083a64daf294518aed65de492dd2b4de7db2cebcd78a96ed8937  bye-bye-2026-first-saturday-of-2027.html
    c6bfdff5e4318e457a390923b2609f5b429bca781d75f7e1429fb7fae44ee4b2  the-first-cumbias-of-2027.html
    39e21a3811b0d0d39663b53bfec9a8b58d7f1ff59a008960c4b8f02d206ba634  README.md
    7fbc70b64b9006fafc3e766123c124a482f601ada6459e5a21d6e4fcef9d75cc  around-town.html
    3a094fc7437276d13735597af42a69dd3295256632c82240ae8c259b940ee3ea  leads.csv

## December 26, 2026 · Manual discovery directory and editorial plan

[Source directory](../2026-12-26-around-town/sources.csv) is a per-source ledger with exact URLs, intended beats, verification date, evidence and next check. [Editorial plan](../2026-12-26-around-town/PLAN.md) and the manual ingest runbook reference the initial 15 leads. These are research and operator guidance only. All following references received or revisited on 2026-12-26.

- User reference https://www.instagram.com/fresnouncensored/?hl=en · previously reviewed five examples. Adopted as a manual discovery lead only. No additional automated social access or rights granted.
- Official link checks on https://carlosfromfresno.com/ , https://www.fresno.gov/fb/ , https://fresnoland.org/ , https://abc30.com/ , https://gobulldogs.com/ , https://www.downtownfresno.org/ , https://www.fresnostreeteats.com/ , https://www.fresnoartscouncil.org/ , https://www.mezcalloungefresno.com/ , https://www.clubencorefresno.com/ and https://www.thebigfresnocardshowllc.com/ · tested public owner pages in Chromium for outbound URLs. Exact selected profile links are in sources.csv. Directory adopted for manual checks. Linked handles are candidates until reviewed. No guarantee of current access, authorship or reuse rights. The Mezcal collaboration and venue links differ, so verify at the venue.
- https://www.youtube.com/channel/UCEs-K_xio8n6PKKbTCZpaSA · indexed result for ABC30 reviewed. Candidate for local news tips. https://support.google.com/youtube/answer/3046356?co=GENIE.Platform%3DDesktop&hl=en · reviewed channel-switching guidance for the reported existing channel. Public search could not identify its owner. No sign-in or account changes. Defer verification to the channel owner.
- Base 2b8872670f44a37a6a76c10a47f896f3d41fa5ab with existing uncommitted work. Read-only cloud-dev check confirmed the same 568 active IDs and 167 proposed additions still pending at about 18:50 Pacific. Vite 7.3.2 on http://127.0.0.1:5182/ with https://api.whatupfresno.com captured at widths 390 and 1440. Windows returned 200. Offline review tested in Chromium shell 1228 for both widths, all six screenshots, four views, 15 leads and all five channel filters. No deployment or database writes.
- SHA-256 values for the link check log, directory, plan and external offline review respectively.

      e8275fce360341603e8c3c517c2733d846fe954b2e9becbc546e808565add459
      e0d88a8bbd511d71dc0f92df5d79ccd59b63d740145a5abba713427dcb3cd5c3
      7af817f5f8d0161401da630b0574a06026570793b5a9e994db16273c3d3fa9b7
      6c3dbea0283fd4ff9a84288ecb4fafb5998c04664f367073b7236132140140c4

## 2026-12-26 · Holiday discovery, venue schedules and editorial preview

Received and reviewed Dec 26, 2026. User screenshots under C:/Users/ranve/AppData/Local/Temp/ are visual references only. Original illustrations and What Up Fresno components are used in the app. Tested on branch codex/fresno-coverage-1226, base 2b8872670f44a37a6a76c10a47f896f3d41fa5ab plus working changes. No production release.

| Evidence | Finding | Local result and next action |
| --- | --- | --- |
| codex-clipboard-b189cb0a-f3d8-4e07-9f22-67ac3cbc7cdc.png and https://whatupfresno.com/ | Homepage included started listings, seasonal misses and an art gap. Two small priority-sorted pools and a six-hour lookback contributed. | Tested Pacific eligibility, holiday windows, repeat suppression and ranking on public data. Honor editorial pins, skip passed starts, omit weak fillers and keep venue schedules chronological. Review holiday weights after each major holiday. |
| codex-clipboard-0269310d-b2e8-43ce-b4a1-36f33f0349f8.png and https://heyfresno.com/ | Image-first category navigation, free and all listings. | Adopted independent illustrated categories with counts from the same data as results. Seasonal, markets and free can overlap base categories. 42-day initial view, 12-month expansion. Neighborhood grouping excluded. |
| codex-clipboard-c78a720d-85cb-4d3e-a794-a905bef67880.png and https://heyfresno.com/venues | Venue cards show what is coming up. Reference screenshot reviewed, direct web reader did not return the venue page. | Adopted venue search and next event context. Selland aliases share one schedule. Tower lounge remains distinct. Verified 62 venue groups in the initial horizon. |
| codex-clipboard-ef6a8b3d-3deb-41b8-838b-435ce9aede30.png and https://api.whatupfresno.com/venues/save-mart-center | A large schedule benefits from switching between dense chronological rows and visual browsing. | Verified both layouts, 38 Save Mart events and two Gonzaga search results. Checked 66 Chukchansi Park events via live fallback and 12 Selland listings. Local API pagination still requires deployment. |
| https://www.gcplayers.com/see-a-show/ and https://images.squarespace-cdn.com/content/v1/65ab252d1d35cd21d2074d37/9ce67559-0299-483c-83b9-a519f88e328b/12.png | Production-specific poster. A second Holmes image on the page is for another show. | Adopted only for matching theatre and title without existing art. Tested browser image natural width of 2500. |
| https://www.strummersclub.com/shows/2026/12/31/nye-2027-decades-party-70s-vs-80s-vs-90s-vs-2000s-bangers and https://images.squarespace-cdn.com/content/v1/5354320ae4b0b5927b888e0b/1796870678317-KM0N6D8YNULLYPZLWGFQ/NYEstrumWEB.jpg | Organizer’s Dec 31 show and poster. | Adopted title-specific replacement of generic Ticketmaster category image. Verified in local preview. |
| https://www.gcplayers.com/see-a-show/private-lives and https://www.eventbrite.com/e/monophonics-at-fulton-55-tickets-2006815802086 and https://www.strummersclub.com/shows/ | Feb 26 opening, March 27 ticket time and Jan 26 Merkules venue start. | Reviewed against cloud-dev snapshot. Corrections and link proposed only. |
| https://www.cffma.com/events/marvel-munchies-mcu-1122027 and https://www.bootsinthepark.com/fresno/book and https://www.eventsfresno.com/events/sports | Market theme, festival date and hockey cross-check. | Reviewed against snapshot. Preserve existing market pin. Use earlier verified gate time. Skip unconfirmed Feb 6 hockey date. |
| [Organizer URLs in the four drafts](../../../apps/web/src/features/stories/issues.ts) | Dated claims, admission details and event links for the Dec 26 issue. Each story carries exact primary links. | Reviewed in web reader and checked four dev routes. No footage rights inferred. Drafts excluded from production bundle. Recheck offers, door times and changing dates before publishing. |
| [Local organizer checks](../../../workers/ingest/scripts/editorial-sources.mjs) | Independent supplemental discovery from the four public organizer sites. | Live test returned 28 Arts Council entries, five Mezcal notices including a closure, one Encore item and a multi-date announcement. These are raw leads, not new approvals. Reconcile closures, times, local area, duplicates and series manually. |

The [source directory](../2026-12-26-around-town/sources.csv) and [initial leads](../2026-12-26-around-town/leads.csv) remain active. The directory feeds the local Story desk. The desk stores edits and review flags in browser storage, with a draft export. It does not publish, authenticate to social networks or attach video tools.

Artifact SHA-256 values from the Dec 26 test, including the local-only candidate packet hash. No candidate records checked into git.

    51b471b10bc516db32b2b7169a5339f757acf888c5ad45ec91193298de3d8bf1  apps/web/public/brand/fresno-scenes.webp
    d8fe7a9b2ce71d4f895eaaa2d8cf9f020d97bd1cc6f69b856ad1bf80db2363bb  apps/web/public/brand/fresno-games.webp
    5448108e2be33005d4bb4f32cf5c7c856a1e30339246a2c0a076a5b057b20cfc  apps/web/public/brand/fresno-venues.webp
    81c4cdd9d480f8307985633499a12b844dcf486f8667b1b637caf039b864f8cf  apps/web/public/brand/around-town.webp
    2d259ae3c10c578f0b1f58a988500b9d0a90ccac04802e9bb94406f949d809c7  apps/web/src/features/discovery/catalog.ts
    3d929efc5789a4cb80ed038c5a880bb4c82cc5bb22e1d97ec6c64f45772be8e0  apps/web/src/features/stories/issues.ts
    0b13e80afa5b5eb70f54745f9a0f4940b44ef6ce7c309c8cbf0d6f05e1b76642  workers/ingest/scripts/editorial-sources.mjs
    acdc7de103c7d2948f79e78b6a9e871853995b07cd048e22966640dcb7b7badb  scripts/decision-packet.mjs
    626f05a9dd4bbe2b0ff05955a98a9a85377d30b76fa6edc9506894f7eac40cef  verified-batch.json
    d1c1fb4af75366b5809d8e95aaed1dbcfe94a528bfb2e721bedb85606bdce7fd  new-sources.json
    efb1c5897211660ef2037c3ec6b790cb1d6868309b25747d067949af5cfb8c34  fresh-candidates.json
    d101cf272aa14b62b1ce469ca364cbe7264b7a94e345ef851c0070d4be60b1d6  fresh-events.json

## 2026-12-26 — Trader Joe’s in northwest Fresno

**Received** 2026-12-26 from the user's Herndon tip. **Candidate** for a short local business story, outside the event approval queue. Before logging the tip, a case-insensitive Trader Joe search of 78 eligible research, story and run files found no match on the working tree based on 2b8872670f44a37a6a76c10a47f896f3d41fa5ab. Missed by this run. No publication or media clearance.

Evidence checked 2026-12-26, web review only. No scraper tests.

- [GV Wire, Dec 21](https://gvwire.com/2026/12/21/fresno-city-council-cleared-way-for-trader-joes-on-herndon-in-may/) — reviewed. Reports a second Fresno store confirmed to The Business Journal, a May council action allowing grocery use and a source describing talks at Herndon and Brawley. Attribute the site to reporting.
- [Daily Fresno, Dec 22](https://dailyfresno.com/news/2026-12-22/trader-joes-herndon-brawley) — reviewed. Repeats GV Wire on the site, avoid counting as independent confirmation.
- [Trader Joe’s directory](https://locations.traderjoes.com/ca/fresno/) — reviewed. No second address listed at review. Recheck before recording.
- [City item 26-514](https://fresno.legistar.com/LegislationDetail.aspx?FullText=1&GUID=5925B445-E427-4B45-91F7-F1325ABDC62F&ID=8000284&Options=&Search=) — indexed excerpt supports grocery use, full record inaccessible in this check. No tenant confirmation inferred.
- [The Business Journal](https://thebusinessjournal.com/trader-joes-new-fresno-store-brawley-crossing/) and [Fresno Bee](https://www.fresnobee.com/news/business/article318591560.html) — deferred, direct articles unavailable in this check.

**Pitch** — Open with a map marked “Possible site” at Herndon and Brawley. Explain how a medical office proposal became a grocery project. End with the two open questions, the address and opening date. Add local retail openings and city land-use decisions to the next manual news sweep.

## 2026-12-26 — Local news discovery

Received and reviewed 2026-12-26 in response to the Herndon tip above. **Tested and adopted locally** for discovery only. Local read-only manual step and standalone repeat on Node v24.15.0 and pnpm 11.2.2, working tree based on 2b8872670f44a37a6a76c10a47f896f3d41fa5ab. No distribution rights assumed. The URLs below supplied public metadata. Counts are recent valid same-host entries before cross-feed deduplication, not verified stories.

| Source checked December 26 | Local result | Decision and next check |
|---|---:|---|
| https://gvwire.com/category/business/feed/ | 10 | Adopted for store and council leads. Found the Herndon report missed by https://gvwire.com/feed/ (tested, 10 items, deferred as too broad). |
| https://gvwire.com/category/local/feed/ | 10 | Adopted for local changes. Check safety-sensitive subjects manually. |
| https://gvwire.com/category/food/feed/ | 2 | Adopted for food leads. Check local relevance. |
| https://thebusinessjournal.com/news/retail/feed/ | 10 | Adopted for shops, restaurants and markets. Confirm owner notices. |
| https://thebusinessjournal.com/news/real-estate/feed/ | 10 | Adopted for construction and housing. Confirm permits. |
| https://fresnoland.org/feed/ | 10 | Adopted for public affairs and food. Check original records. |
| https://fresnoland.org/category/development/feed/ | 2 | Adopted for land use. Check votes separately. |
| https://abc30.com/feed/ | 16 | Adopted for local features and breaking updates. Drop out-of-host syndication. |
| https://munroreview.com/feed/ | 2 | Adopted for arts. Confirm organizer dates. |
| https://dailyfresno.com/news | 12 | Adopted for roundups using dated cards. Trace origin and monitor markup. |
| https://www.fresno.gov/feed/ | stale | Tested, deferred. Latest June 17. Use https://agendas.fresno.gov/ as a manual lead only, no automated verification. |
| https://www.instagram.com/fresnouncensored/?hl=en | manual | User-supplied clip lead retained in existing checklist. Rotation tested, account content not accessed in this run. |

At 2026-12-27T04:29:38Z the isolated chat-mode news step collected 82 distinct recent links, 28 topics, five picks and no source warnings. The repeat found 28 seen and zero new topics. The two Herndon links clustered as one tentative location lead in position two without a brand-specific ranking rule. The six sensitive exclusions and ten unclassified local items are outside the pitch count. Inspect false negatives each run. Full event promotion, publication and social account access were outside this test.

Additional reviewed feed leads from that run, received December 26, all **candidate** with metadata and grouping tested only. Confirm independently before writing.

- https://abc30.com/story/stevens-bicycles-clovis-closing-71-years/20185316/ and https://abc30.com/story/stevens-bicycles-clovis-close-more-70-years/20198694/ — same outlet and closure. Verify last trading day.
- https://thebusinessjournal.com/cracked-pepper-cafe-opens-fresno-city-hall/ — verify current public hours and building access.
- https://abc30.com/story/clovis-butcher-cuts-rest-masterpieces/20198271/ — verify creator and rights before any reuse.
- https://abc30.com/post/nick-benedetto-expected-become-fresno-states-head-coach-espn-sources-say/20197719/ — verify school announcement before reporting.

SHA-256 of tested discovery files and private outputs

    8973dca893348d258ce034685b08f5815bff753c9607b41ff31ffc337e9d8aed  workers/ingest/scripts/discover-stories.mjs
    8352fb959f1112ac2a4680b4c2a7ee5c3ab3fe6871820082ef0c513750da7629  workers/ingest/scripts/story-discovery.mjs
    bab0340dbc069a7514d133a996da62d84752ebe15e1a33deec6c34983335717b  workers/ingest/scripts/story-discovery.test.mjs
    720982d5ae0cd3ae145c300f74832c265d3be2b605c2b677cd86e66282f55bc2  scripts/ingest-promote-all.sh
    bfdcbba35fb6ab9a3d7a2ff9c41edea87e4f8b7c3bb57bb3dcfef75c954efd8e  scripts/ingest-scheduled-local.sh
    e163d2227eed051c1a274881cdc23f059e9b0536b79712e75e6b5a1308d8c16d  package.json
    e0d88a8bbd511d71dc0f92df5d79ccd59b63d740145a5abba713427dcb3cd5c3  docs/research/2026-12-26-around-town/sources.csv
    d0e50efbdffc5772175f4def4ee626e8477affe37fd6b289f953de5c1b0b1cc9  Fresno-story-discovery-2026-12-26.txt
    e850c32b5738b50c17456205e768ec5a72c21cf35d9c13443ffef927a9bb9e7e  Fresno-story-discovery-2026-12-26.json
