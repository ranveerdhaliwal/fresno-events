# HeyFresno feed and What Up Fresno coverage

December 14, 2026 Pacific · the local comparison ledger · [Discovery plan](../EVENT_DISCOVERY_PLAN.md)

**Use the JSON feed to find overlooked events and schedule conflicts during manual promotion. Verify facts with the organizer, then route corrections through the existing review queue.** The biggest immediate wins are 28 local leads in four weeks and a confirmed Tig Notaro reschedule. The full catalog adds insight into which recurring sources deserve direct integration.

## What is accessible

All three published feeds returned HTTP 200 from an ordinary GET without credentials. JSON also returned a public CORS header and an ETag. This was a read of published endpoints, with no assumptions about private access or guaranteed uptime. The [publisher's terms](https://heyfresno.com/terms/) explicitly welcome use of the machine-readable event data, distinguish editorial writing and artwork, and restrict page scraping. Use feed facts, link to the source and organizer, and supply our own copy and independently permitted images.

| Public feed | Observed contents | Proposed use |
|---|---:|---|
| [JSON](https://heyfresno.com/events.json) | 409 unique IDs, 38 fields, 585,941 bytes | Primary comparison snapshot |
| [RSS](https://heyfresno.com/feed.xml) | 60 items, all linked to JSON listings | Optional change signal |
| [iCalendar](https://heyfresno.com/calendar.ics) | 201 VEVENT components, 25 date-only starts | Reference for exports. Do not sum the feed counts. |

The JSON lists 198 distinct outbound URLs across 67 normalized hosts. Many are shared calendars. These are published references. Their collection method and any private endpoints are unknown. For example, 66 Grizzlies games link to the same single-game ticket landing page. A shared ticket URL alone cannot identify an occurrence.

## Coverage

The feed spans December 14, 2026 through October 17, 2027. Our matched-date cloud-dev sample contained 641 scheduled events and 1,075 candidate rows across statuses. We used the local calendar date, including that morning. HeyFresno tagged 321 rows Fresno and 31 Clovis. We found 566 scheduled rows with one of those venue cities. They sometimes condense a whole production or multiple shows into one row, and we often publish one listing per performance. These numbers describe data shapes. They cannot establish which site has more unique experiences.

| Disposition of HeyFresno rows | First 28 days | Full window | Interpretation |
|---|---:|---:|---|
| Likely same-day coverage | 30 | 178 | Same program/date, including rows with TBA time. One match can cover only part of a run. |
| Local event leads | 28 | 104 | 90 distinct feed series keys overall. Requires organizer and duplicate checks. |
| Civic leads | 13 | 30 | Separate scope decision. Includes 15 Fresno Unified and seven Clovis municipal listings. |
| Fresno State beyond our fetch range | 0 | 29 | Track until the existing 90-day source reaches each date. |
| Specific exceptions | 6 | 11 | Three queued, three time conflicts, one each of reschedule, related date, probable alias, prior rejection and cancellation. |
| **Fresno / Clovis subtotal** | **77** | **352** | December 14–January 10 in the first column |
| Other town tags | 25 | 57 | Regional scope. Geography checked separately, excluded from the local lead count. |
| **All rows** | **102** | **409** | Counts reconcile to the JSON file. |

Of the 104 leads, 80 are tagged Fresno and 24 Clovis. Sixty-five fall in the first 90 days. There are 55 sports and 19 arts/theater rows. Five have TBA times, 16 carry a run label, and 21 have approximate pins. Those flags can overlap. Our 298 local scheduled occurrences over the first 28 days include 109 library and 103 tourism-source rows. Areas where our schedules are already strong include all 66 local Grizzlies rows, 17 Tower Theatre site rows, seven Save Mart Center site rows and five Fulton 55 site rows.

**How to use the CSV.** Each row contains a dated source ID, program facts, the outward link, HeyFresno permalink, comparison result, and next check. The first 104 are candidates for research. The 57 regional rows are set aside for separate assessment. Times are Pacific. Use the snapshot date for context since links can change. No event was submitted or approved from this research.

## This weekend, December 18–20

Of 20 locally tagged feed starts, ten have likely calendar matches and one is a probable alternate title for Rainbow Ballroom. Nine deserve investigation. A feed start is the date on the row, so the nine include ongoing attractions.

| Lead | What the primary source supports | Next check |
|---|---|---|
| [Shop Late in Old Town Clovis](https://oldtownclovis.org/events/) | December 18 | Confirm hours and participating locations. |
| [Clovis horse carriage rides](https://www.clovisca.gov/tourism/events/holidays_in_clovis/horse-drawn_carriages.php) | Dec 18, 19 and 20, 1–4 PM | One feed listing represents three afternoon sessions. Confirm pickup point. |
| [Christmas at Kearney](https://www.valleyhistory.org/christmas-at-kearney) | Friday through Sunday tours at noon, 1:30 and 3 PM. Separate Dec 18 Succulent Social. | Check ticket availability and exceptions. Use a seasonal parent with selectable slots. |
| [BabyBee and the Goodfellas and Fritzoe](https://gazebogardens1922.com/calendar/live-music-calendar/) | December 18 and 19 respectively | Confirm set times. The calendar confirms acts and dates. |
| [Clovis Rudolph Run](https://runsignup.com/Race/CA/Clovis/ClovisRudolphRun) | December 19 | Confirm the current price tier. One feed price mentions a November cutoff. Separate virtual entry from in-person activities. |
| [Bilingual storytime](https://arteamericas.org/event/bilingual-storytime-12-19-26/) | December 19 | Check entrance and registration at the consulate. |
| [Summer Fox karaoke](https://summerfoxbrewing.com/calendar/public-calendar/) | Two sessions on Dec 19, both 7–10 PM | Keep both the Fresno and Clovis branches. Same title and time can describe two valid sessions. |

## Where to invest in sources

Volumes count local leads grouped by the host of the outbound link. These counts precede independent verification. Start with the first three pilots with the existing seasonal watchlist.

| Priority | Source and lead count | Why and how to qualify |
|---|---|---|
| 1 | [Fresno Monsters on Ticketor](https://ww1.ticketor.com/fresnomonsters/Event/ontario-jr-reign-vs-fresno-monsters-366239) · 14 | All 14 fall within 90 days. The January 8 listing confirms 6 PM. Match by ticket event ID, opponent, date and Gateway Ice Center. Keep separate from the Falcons at Selland Arena. Verify the pin. |
| 1 | [RunSignup](https://runsignup.com/Race/CA/Clovis/ClovisRudolphRun) · 26 | 51 references overall, 27 local, one [cancelled](https://runsignup.com/Race/CA/Fresno/SANTASFUNRUN). Ten active leads within 90 days. Confirmed date samples include the [Jan 1 Clovis 5K](https://runsignup.com/Race/CA/Clovis/ClovisNewYearsDay5k) and [Jan 9 Día de los Reyes race](https://runsignup.com/Race/CA/Fresno/DiaDeReyes). Use race edition, registration and location. |
| 1 | [Summer Fox](https://summerfoxbrewing.com/calendar/public-calendar/) and [Gazebo Gardens](https://gazebogardens1922.com/calendar/live-music-calendar/) · 4 each | Direct calendar review found ten additional dated sessions beyond these eight. Both regularly refresh and test branch and recurrence handling. |
| 2 | [Good Company Players](https://www.gcplayers.com/see-a-show/) · 8 and [Fresno Art Museum](https://fresnoartmuseum.org/exhibitions/current-exhibitions) · 7 | Separate production runs, bookable shows and continuous exhibitions. Check Shrek and Little Women performance nights. A museum opening-hours date is not an opening-night event. |
| 2 | [Falcons](https://www.fresnofalconshockey.com/single-game-tickets) · 5, [Clovis Rodeo](https://www.clovisrodeo.com/rodeo-daily-schedule/) · 5 and [Big Hat Days](https://modules.clovischamber.com/events/details/89th-annual-big-hat-days-2633) · 2 | Check Feb 6 hockey first. Chamber confirms Apr 3, 9–6 and Apr 4, 9–5. Use daily parent schedules with distinct ticketed performances. |
| 3 | [Keyboard Concerts](https://keyboardconcerts.org/concerts/season-55/raul-prieto-ramirez/), [South of Shaw](https://southofshawbeer.com/events), [Home & Garden Show](https://www.fresnoshows.com/springshow-information) | Check January 10 recital at 3 PM, December 17 Bring Your Vinyl Night and December 19 Santa Crawl, and March 5–7 Fairgrounds booking. Treat the crawl as one activity across stops. |

**Ten additional dates from organizer calendars.** In the December 14–January 10 sample, Summer Fox lists Clovis bingo Dec 22 and 29, Fresno trivia Dec 23 and 30, and karaoke at both branches on Dec 26. Gazebo Gardens lists Home Before Dark Jan 2, Jerry Thurston Jan 7, Down the Road Jan 8 and The Funksters Jan 9. These six branch sessions and four music dates were absent from the feed as distinct dated rows and from our dated venue/title checks. Keep these outside the 104 count. Check holiday exceptions and exact times before adding. [Summer Fox calendar](https://summerfoxbrewing.com/calendar/public-calendar/) · [Gazebo Gardens calendar](https://gazebogardens1922.com/calendar/live-music-calendar/)

## Corrections and discrepancies

1. **Confirmed missed reschedule.** Two February 5, 2027 Tig Notaro candidates marked duplicate both link to our [November 14 listing](https://whatupfresno.com/event/tig-notaro-out-of-nowhere-2026-11-14-1930). The organizer and Ticketmaster confirm February 5 at 7:30 PM, and the original Ticketmaster link retains event ID `1C006497B67383EF`. The two candidates have different source identifiers. These were the only two cross-Pacific-date links found among the 115 duplicate candidates in the sample. Move the existing event, preserve its old URL, update source links and verify a single future performance. Test the unique-URL linking branch before attributing root cause. [Warnors](https://warnorscenter.org/all-categories-list-do-not-delete/events/tig-notaro) · [Ticketmaster](https://www.ticketmaster.com/tig-notaro-out-of-nowhere-fresno-california-02-05-2027/event/1C006497B67383EF)
2. **Three start conflicts.** Our 8 PM Tom Segura time agrees with the official box office, which lists doors at 6 PM. The feed lists 7 PM. For the January 15 Nu-Metal Party the venue shows 8:30 PM and our listing shows 9 PM. Recheck the exact ticket before changing it. For March 4 Falcons hockey, reconcile the feed's 7:05 PM, our public 6:05 PM and an unapproved 10 AM venue change using a game-specific source. [ATG](https://us.atgtickets.com/events/tom-segura/saroyan-theatre/) · [Strummer’s](https://www.strummersclub.com/shows/2027/1/15/the-nu-metal-party) · [Falcons](https://www.fresnofalconshockey.com/single-game-tickets)
3. **Same room, conflicting titles.** The feed has Christmas Classics and a Coldplay tribute at The Grand 1401 at 8:30 PM on December 17. Our Coldplay candidate was rejected. Our Christmas Classics listing is December 18. Fever shows December 17–18. Resolve each ticket session before reopening or adding anything. [Fever](https://feverup.com/m/627894)
4. **Museum run discrepancy.** The feed labels Art of the Word through July 18. The museum lists June 27, 2027. The four Dec 17 exhibition rows also describe exhibitions already open since August. Prioritize factual span dates and use upcoming openings in a separate view. [Museum](https://fresnoartmuseum.org/exhibitions/current-exhibitions)
5. **Fetch horizon.** GoBulldogs requests 90 days. The first of 29 later rows is March 16 baseball against Pacific. Evaluate a low-frequency season check in the manual workflow. Flag significant sports missing inside the current window separately. [Schedule](https://gobulldogs.com/sports/baseball/schedule/2027) · [Current scraper](../../workers/ingest/src/scrapers/gobulldogs-api.ts)

## Data design decisions for the six proposed MRs

| MR | What the feed taught us | Proposed acceptance case |
|---|---|---|
| 1 · Dates and pagination | 108 rows say all-day while displaying Time TBA. Only 45 have a known end. Provide separate date-only, timed, genuine all-day and unknown-time semantics with Pacific local date and explicit end certainty. | A TBA game never appears as midnight or “live now.” Keep our specific Grizzlies game times when the feed gives a date only. |
| 2 · Weekend and calendar | 409 rows have 277 distinct series keys. Only two explicitly include multiple showtimes. Group discovery cards by program, expand ticketable performances on demand. | Ari Matti Jan 9 and Monster Jam Mar 13 each retain both of our performance links and export the selected time. Preserve separate branches for simultaneous karaoke. |
| 3 · Promote All | Use a read-only feed comparison first. Save fetch timestamp, ETag, hash, stable external ID, source link, source facts and field-level differences. Two snapshots within this review had the same hash. Long-term ID stability is unverified. | A moved show enters change review even if the URL matched. A cancellation flags a public listing for confirmation. A missing row or failed feed never removes an event. Existing skips and rejections survive. |
| 4 · Price and area | The feed has 138 nonempty price labels, 28 explicit free flags, 70 approximate pins and four off-map rows. It exposes towns separately from neighborhoods. Keep structured prices, qualifiers, confidence and provenance. | Unknown is distinct from paid. A ticket tier that expired in November cannot set December pricing. Approximate venues are labeled, with directions withheld until verified. |
| 5 · Guides | A run label appears on 29 feed records. Distinguish recurring series, exhibitions, seasonal venues, and event collections. Build guide summaries from dated rows and curated exceptions. | An exhibit and a timed dinner show render differently. Fairgrounds bookings stay independent of the October Fair. |
| 6 · Saved plans and corrections | Keep a stable internal event ID, even when a title, slug or date changes. Preserve a last-checked timestamp and organizer link. | A saved Tig Notaro concert updates to February, displays the change and retains the prior URL. |

### Proposed first dry run

1. During a manual run, revalidate the JSON feed once, cache by content hash and compare with the last successful snapshot. Flag incompatible schema, stale dates and unusually large changes. Continue direct ingestion during outages. Keep the feed comparison isolated from production writes.
2. Compare with publications and the entire candidate lifecycle, including old canonical targets. Resolve unique identifiers first. Check date changes explicitly. Match teams, performer, venue branch, timezone and time next. Treat generic URLs, fuzzy title similarity and approximate coordinates as review hints.
3. Produce a short queue of confirmed changes, likely gaps, future horizon items, conflicts and suppression reasons. Prioritize the next 14 days. Require primary confirmation for changes, price, time and cancellation. Costly detail retrieval and chat enrichment should run only for changed or genuinely new candidates.
4. Measure incremental verified additions per source, manual review time, false matches and time until a cancellation is identified. Run twice with the same input to prove stability. Only then decide which sources justify permanent adapters. Keep newsletters, subscriptions and personalization in the later phase.

## Method and limits

Snapshot comparison on December 14, 2026 at repository revision `451f07f29e95896fef4311e29ddabf5b8d4010e3`. Candidate and publication scope is Pacific midnight December 14 through October 18, 2027 exclusive. Town filters use HeyFresno's own tags and our venue city. Neither is an independently verified boundary. We screened both scheduled and candidate rows, checked overlapping dates and title aliases and reviewed anomalies. No inference of visitor traffic or ranking was made.

For reproducibility, same-day pair scoring normalized case, punctuation, accents and common venue/city words. We weighted title token Jaccard similarity by 45, smaller-title overlap by 25, venue token Jaccard similarity by 20, equal start by 10 and an exact outbound link by 15. A top score of 50 suggested coverage. The comparison then separated manual time, alias, reschedule, cancellation and candidate exceptions. IDs in the 178 likely pairs are unique on each side. Some local events may still be alternate titles, future arrivals or existing entries represented with a different first date. These are research estimates, unsuitable for automatic bulk approval. No private feed access, artwork mirroring, app implementation or database changes were part of this assessment.

[Source ledger, test status and hashes](projects/fresno-event-sources.md#december-14-2026-heyfresno-feed-audit)
