# What Up Fresno · Discovery and coverage plan

December 14, 2026 • Product and engineering proposal • [Research and verification](research/projects/fresno-event-sources.md#december-14-2026-discovery-research)

**Ship a complete, shareable weekend view first.** A visitor should be able to answer “What can we do for free on Saturday near Clovis?”, send the results to a friend, and put one performance on their calendar. The next promotion run should tell the editor which major local events are missing before that visitor arrives.

## Feed audit update · December 14

[Detailed source review and MR acceptance cases](research/HEYFRESNO_FEED_AUDIT.md) · the local comparison ledger

Retain MRs 1–6 as the proposed scope and defer newsletter and subscription work. Start MR 3 with a read-only JSON comparison and a reschedule check across previous publication dates. Pilot Fresno Monsters, RunSignup, Summer Fox and Gazebo Gardens. Keep Old Town Clovis and Kearney in the seasonal watchlist. Prioritize the 28 near-term leads, and evaluate the 30 civic rows as a separate editorial decision. For the first two MRs, preserve separate showtimes, branches, and unknown-time semantics. Require evidence for free and map labels in MR 4, handle exhibitions separately in MR 5, and preserve saved event identities through reschedules in MR 6.

## What the comparison changes

| Visitor need | What HeyFresno does well | What to build here |
|---|---|---|
| Find a plan quickly | [Weekend](https://heyfresno.com/this-weekend/) groups Friday through Sunday, showing day counts, free counts and picks. | A single weekend link from Home, Search and Map. Three date sections with full schedules and a short editorial shortlist. |
| Narrow the choices | [Browse](https://heyfresno.com/events/) combines price, date, category, area and view controls. [Free](https://heyfresno.com/free/) and [Tower District](https://heyfresno.com/tower-district/) have permanent destinations. | Keep filter state when a person switches from list to map, goes back from a detail page, or shares a link. Launch only areas with a reviewed venue list. |
| Understand a season | [Christmas](https://heyfresno.com/guide/christmas/) combines local advice with upcoming dates. [ZooLights](https://heyfresno.com/events/2026-11-19-zoolights-at-fresno-chaffee-zoo/) explains multiple nights. | A seasonal guide that answers practical questions and links to the exact performance, including each evening's availability, prices and exceptions when confirmed. |
| Commit and return | Event pages offer calendar exports. A [weekly email](https://heyfresno.com/newsletter/) gives readers a reason to return. | Calendar export and device-local saved plans first. Reuse the published weekend picks for a newsletter pilot once coverage is dependable. |
| Fix missing or inaccurate listings | The [submission page](https://heyfresno.com/submit/) gives organizers a structured checklist. | Accept a source URL and basic event details into the existing review workflow. Add “Report a change” with the event already identified. |

Use our existing card, day strip, calendar, venue and series components. The advantage worth developing is a reliable schedule for individual dates, including repeated shows and last-minute changes. Keep the What Up Fresno visual identity.

## Baseline and reproducible problems

The December 14 snapshot uses Pacific dates. Daily requests to the public events API cover December 14 through January 10 inclusive. Counts describe scheduled occurrences, including repeated dates. They are a dated test case. Traffic, search ranking, newsletter performance and competitor conversions are unknown.

| Surface | Friday 18 | Saturday 19 | Sunday 20 | What a visitor can reach |
|---|---:|---:|---:|---|
| Published day queries and calendar totals | 21 | 22 | 12 | 55 occurrences across 35 venues. Ten explicitly marked free. |
| Homepage weekend API | Excluded | 22 | 12 | 34 counted before the preview limit. The current “more” path sends people to the month. |
| Map weekly response | 11 | 11 | 6 | 28 weekend records in the response, then the Saturday–Sunday filter leaves 17 eligible records. |

The public weekly request returned 50 of 121 scheduled starts with a null cursor. The internal weekly section counted 100. The calendar already pages through its month. The map and empty-query Search request 100 but the public route clamps to 50. Text search filters dates after retrieving up to 25 matches. For Sunday, December 20, the compiled shared helper returned December 26–27. These are independent causes of missing results. The 17 figure counts matching event records in the payload. A venue can host several events.

- **Price coverage.** Of 302 occurrences, 37 carried an explicit free flag and only 61 had a numeric minimum. None of the 109 library records carried the free flag. Library listings are a high-value verification queue. Free entry, a required purchase, registration and an unknown price need distinct treatment.
- **Location coverage.** All 302 had coordinates, at 70 venues. Ten venues account for 155 occurrences. A listing labeled Corona has a pin in the San Joaquin Valley. Flag that mismatch for review before using it in a neighborhood guide. The 22 Clovis occurrences span just five venues.
- **Repetition.** ZooLights and Christmas Tree Lane account for 28 dates. The best use of a headline slot is one card per attraction with a next-date selector. Keep every scheduled date in daily results.
- **Distribution.** The live sitemap included 642 event URLs and 90 venue URLs. Initial HTML for home, a venue and a current event had the same hash and generic title. React sets metadata after load. Measure first-response content and social previews independently of indexing. Google can render JavaScript. [JavaScript guidance](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics)

## First release · Complete weekend results

### MR 1 · One definition of dates and complete results

1. Centralize Pacific windows in [pacific-date-ranges.ts](../packages/shared/src/pacific-date-ranges.ts). Use local Friday midnight through Monday midnight, exclusive. On Saturday and Sunday default to remaining events this weekend, with earlier days collapsed. Show the actual dates. Roll over Monday. Use calendar-day arithmetic across DST. Keep the general rolling seven-day range labeled “Next 7 days.”
2. Make [Search](../apps/web/src/features/search/SearchPage.tsx), [Map](../apps/web/src/features/event-map/EventMapPage.tsx), [date presets](../apps/web/src/lib/date-presets.ts) and [homepage sections](../apps/api/src/lib/event-sections.ts) share that contract. A filtered request must fetch the selected window. Provide a separate explicit next-weekend choice. Refresh at Pacific midnight and on return to the tab.
3. Extend [event queries](../apps/api/src/lib/supabase-events.ts) and [events route](../apps/api/src/routes/events.ts) with a stable general cursor. Apply date, publication status, area, price, text and map eligibility **before** limits. Keep existing series cursors compatible. Sort full day lists by start time and ID, preserving priority for editorial previews. Fetch lightweight pin data for all matching map pages. Distinguish event count, pin count and events missing coordinates. Use true filtered totals for day tabs and previews.
4. Preserve ongoing events that began earlier and have a verified future end. Treat unknown times separately. Keep sold-out and postponed labels explicit and exclude cancelled, hidden or superseded listings from recommendations. Reuse the [month pagination pattern](../apps/api/src/lib/event-calendar.ts) and compare ID sets after filters. Prevent stale responses from replacing a newer selection.

**Acceptance.** Reproduce the December snapshot as fixtures. Weekend returns 55 occurrences in the complete fixture and 34 when scoped to Saturday and Sunday. Friday returns 21. All 121 weekly rows paginate without gaps or repeated IDs. A Saturday event ranked 26th among unfiltered keyword matches appears when the date is narrowed. Sunday morning shows that Sunday. Cover a month boundary, a year boundary, both DST transitions and a mobile device set outside California. Existing calendar, venue and series paths still work.

### MR 2 · A weekend people can share

- Add a permanent **This weekend** link near the home headline. Replace the ambiguous month jump on a filtered preview with “See all weekend events.” Link to a specific dated weekend when sharing plans so a Friday text still opens the same weekend on Monday. Keep a rolling canonical URL for search.
- On a phone, show the date span, compact day selector and counts, then up to three picks and chronological results. Keep filters reachable with one hand. Start with Free, Family, Music, Area and More. Show a clear reset and active filter count. A map toggle carries selected day and filters. Keep back navigation, scroll and selection intact.
- Example path for a Saturday plan — `/this-weekend?start=2026-12-18&day=sat&area=clovis&free=1`. When empty, offer “All Clovis events” and “Free anywhere” with real counts. Never broaden silently.
- Seed picks from the existing [homepage curation](../apps/api/src/lib/homepage-curation.ts). Respect manual pins and remove expired picks. Offer different experiences when supply allows, such as a holiday outing, a family activity and a live show. Group repeat performances for picks only. Avoid showing the selected occurrence twice in the same visible list.
- On detail pages show the selected date, price qualifier, venue, source link and **Add to calendar** next to directions and tickets. Offer Google Calendar and an ICS download for that occurrence. Use a stable occurrence UID, Pacific timestamps, escaped text and the canonical link. Preserve unknown end times. Disable timed export for TBA. Explain that a downloaded calendar entry is a snapshot.

**Acceptance.** A mobile visitor can go from home to a free Saturday listing, switch to Map, open the event, return and share the same filtered result. Verify keyboard access, screen-reader labels, 360 px layout, native calendar import, multiple showtimes and an empty area. Measure calendar export requests separately from confirmed attendance.

## Editorial work that starts alongside MR 1

### MR 3 · Make gaps visible in every manual Promote All

Add an upcoming coverage section to the existing run summary before bulk approval. Reuse the candidate, source and occurrence links. Report expected listings with no match, source declines, stale content, suspicious pins, unresolved holiday exceptions, prices needing confirmation and ambiguous duplicates. A failed fetch means coverage is unknown. Preserve all approval, skip and hold decisions. A report should identify the affected dates and the exact fix.

**First source pilots.** The following appeared in the comparison feed. I checked organizer pages and searched published titles and candidate titles for the 28-day window. No corresponding title surfaced. Different titles can still refer to the same occurrence, so compare date, venue and source URL before adding anything.

| Pilot source | Test case | Promotion rule |
|---|---|---|
| [Old Town Clovis](https://oldtownclovis.org/events/) | Shop Late on December 18 and carriage rides on applicable December 18–20 dates | Confirm hours and boarding location per day. Never infer a daily schedule from the date span. |
| [Clovis Rudolph Run](https://runsignup.com/Race/CA/Clovis/ClovisRudolphRun) | December 19 | Treat distance options as part of one race unless there are separate public programs. Evaluate race listings for ongoing source coverage. |
| [Valley History](https://www.valleyhistory.org/christmas-at-kearney) | Christmas at Kearney and the December 18 Succulent Social | Separate bookable tours from special activities. Confirm dates and availability from the operator. |

Start with a reviewed source watchlist. Use the existing manual ingestion path for one-offs, then build adapters for sources with stable dates, identifiers and repeat value. For the first two runs compare unique eligible additions, matched duplicates, conflicts and review time per source. Use organizer calendars as evidence. The comparison feed is a research input.

**Seasonal workflow.** Put Christmas, Hmong New Year, the Big Fresno Fair and major festivals on an editorial calendar. During each manual run, surface events entering 90-, 60-, 30- and 7-day windows. Record “dates announced, program pending” separately from “no dates found.” Check dates, ticket changes and cancellations again on the final pass. The annual Fair guide links to individual shows by day, stage and start time. Year-round Fairgrounds bookings stay separate. Never expand an unconfirmed recurrence through a holiday or merge distinct performances to simplify a guide.

### MR 4 · Reliable admission and neighborhood filters

**Admission.** Audit the [current price formatter](../apps/web/src/lib/event-price.utils.ts) against the promotion zero-price checks. Use one shared policy for cards, guide counts, filters and structured data. Preserve unknown admission. Treat a zero placeholder as unverified unless the source supports it. Distinguish free entry with registration, paid add-ons and required purchases. Start by checking library policy, exception language and dated organizer descriptions. Store evidence and preserve manual overrides through refreshes.

**Location.** Start with a reviewed list of venue IDs and aliases. Use city boundaries for Clovis, and curated venue assignments for Tower District and Downtown Fresno. Old Town Clovis is a smaller area within Clovis. Require address and pin agreement before assigning an area. When a pin is uncertain, keep the result in the appropriate city list and flag it for review. Audit the top ten venues first, then the remaining 60 from this sample. Keep neighborhood and event category independent.

**Acceptance.** Every free result has source evidence. Unknown and minimum-purchase cases stay out of Free. Every promoted area has checked examples inside and outside its boundary. The same filters yield the same event IDs in query results and on the map, with omissions explained.

## Second release · Pages worth returning to

### MR 5 · Curated guides and dependable link previews

Launch in order of actual supply. Start with the weekend page, then a free guide and a seasonal guide. A December release can use Christmas lights if still timely or New Year’s Eve once verified. Next test Tower District, Downtown Fresno and Clovis. Hold area pages with insufficient current listings. Add a guide only when it answers a recurring question and has an owner and review date.

- A guide stores an intro, practical notes with sources, inclusion rules, ordered exceptions, editorial pins and review dates. Resolve current occurrences from the same query as the list. Use a stable URL and dated page heading. Expired guides should show the next confirmed season or a clearly labeled archive.
- Example holiday page — lights by neighborhood, Santa photos, performances and free outings. Answer walk versus drive, cost, registration, accessibility and which nights are actually open. For ZooLights show the next confirmed session and a date picker. Use the existing [series model](SERIES_EVENTS.md) and link each independently ticketed performance to its own URL.
- Pilot first-response HTML on a guide and one event template using the current Cloudflare deployment. Reuse shared SEO builders, send a meaningful title, description, image, canonical URL, visible heading and links for all visitors. Avoid duplicate managed tags on client navigation. Invalidate on promotion or cancellation, with a short fallback lifetime for time-sensitive pages. Keep admin pages outside public caches.
- Extend [sitemap generation](../apps/api/src/lib/supabase-events.ts) for curated routes only. Keep arbitrary filter combinations and expired snapshots out. Use single-event markup on the corresponding detail page. Test raw HTML, rendered HTML, link previews, missing slugs and structured data before expanding. [Google event guidance](https://developers.google.com/search/docs/appearance/structured-data/event)

### MR 6 · Keep a plan and improve coverage

1. Replace the [Saved placeholder](../apps/web/src/router.tsx) with device-local saved event IDs, updated from canonical records. Resolve merges, flag moved or cancelled events and show the next date only as an explicit choice. A shared plan includes only the public events a visitor selects. The current [saves API](../apps/api/src/routes/saves.ts) needs auth for cross-device sync, which can wait for demonstrated use.
2. Add “Submit an event” and “Report a change.” Start with a structured email draft if the inbox is staffed. Capture organizer link, dates, price, venue, image permission and contact details. Keep contacts private. A later form can create moderated candidates with duplicate checks, spam controls and a correction link to the published ID. Never auto-publish a submission.
3. Pilot a Wednesday digest from the same reviewed picks. Generate a preview on demand, include one free plan when available, verify links and dates, and require editorial send approval. Start only with a confirmed opt-in list and unsubscribe handling. Evaluate after four issues. Add followable venue or series feeds later if calendar exports show demand. Keep manual promotion and chat enrichment.

## Delivery and measurement

Rough effort for one engineer familiar with this codebase, assuming the existing deployment and moderation workflow. Estimates exclude elapsed time waiting on external organizers, email-provider setup and ongoing editorial work.

| Work | Effort | Release gate |
|---|---:|---|
| MR 1 dates, pagination and totals | 3–5 days | Date and ID parity on the saved cases, including Sunday |
| MR 2 weekend UX and calendar export | 3–5 days | Mobile share, back navigation and calendar import verified |
| MR 3 coverage report and three source trials | 2–4 days | Every gap has a source, disposition and next check. Adapters estimated after trials |
| MR 4 admission and area data | 3–5 days | Evidence and pin review for launch areas |
| MR 5 guide template and initial HTML pilot | 4–7 days | Live guide, canonical and cache invalidation checks pass |
| MR 6 local saves and contact pilot | 3–5 days | Saved events survive reload and changed listings are explained. Email sending is a separate decision |

**Measure the outcome.** Verify the existing analytics integration actually receives events. Record a baseline before changing navigation. Use a four-week comparison across equivalent weekdays, separating holiday traffic. The primary measure is the share of weekend-page visits leading to a ticket, directions or calendar action. Track empty searches, filter resets, map omissions, successful shares, guide-to-detail visits and returns. Avoid collecting raw search text, exact locations or contacts. Treat action clicks as intent. For a new page without baseline traffic, first compare against existing weekend-filter sessions.

**Operational guardrails.** Check source failure counts, time from organizer announcement to publication, duplicates per 100 reviewed listings, events missing price evidence, review time and Sunday/date regressions. Audit the first release against both the full filtered result set and headline counts. Expand neighborhood pages and the digest only if the team can keep them current.

**Defer for now.** A broad city-services directory, full visitor accounts, push alerts, dozens of category-by-neighborhood pages and a frontend rewrite all add maintenance ahead of the core weekend use case.
