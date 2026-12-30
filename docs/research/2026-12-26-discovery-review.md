# What Up Fresno discovery review · December 26, 2026

**Recommendation** — Make the next 28 days dependable first. The six changes in [PR 27](https://github.com/ranveerdhaliwal/fresno-events/pull/27) delivered the foundation. The largest opportunity is filling thin dates from official sources, reconciling multiple listings for one outing and showing people the practical details that let them choose.

[Lead worksheet](Fresno-2026-12-26-leads.csv) · 128 evidence rows, including overlaps, exclusions and program ranges. These are research leads. The private candidate queue and current editorial holds were not queried. Keep existing decisions unless new evidence warrants a change.

## What a visitor sees

I compared [What Up Fresno](https://whatupfresno.com/) with [HeyFresno](https://heyfresno.com/) on a 390 × 844 phone viewport and desktop. Our photo cards and dated listings work well for finding a specific performance. HeyFresno makes it easier to decide what to do without a specific event in mind. Its [weekend](https://heyfresno.com/this-weekend/) and [seasonal guide](https://heyfresno.com/guide/christmas/) sit alongside neighborhood browsing, recurring activities, a weekly email and useful local context. I'd borrow the planning ideas and skip unrelated city directories.

| Original work | Evidence of delivery | Remaining opportunity |
| --- | --- | --- |
| 1. Date coverage | The live homepage fetched offsets 0, 50 and 100. Four API pages returned unique IDs for the audit. | Calendar spillover days mislead users. [December](https://whatupfresno.com/calendar?year=2026&month=12) shows “No events” for Jan 1–3. [January](https://whatupfresno.com/calendar?year=2027&month=1) lists events on all three. The reverse happens on Dec 31. |
| 2. Weekend planning | [This weekend](https://whatupfresno.com/this-weekend) opens the existing homepage filter. Mobile showed day counts, share, area, free and map. The unfiltered map showed 21 listings and 20 pins. [Event details](https://whatupfresno.com/event/zoolights-2026-12-26-1700) offered Google Calendar and ICS. | Keep one list and the current header. Test native calendar imports separately. Explain missing pins and empty filters. |
| 3. Coverage checks | Manual quality review invokes the HeyFresno comparison, source pilots, linked moves and holiday checks. | A pilot counter does not fetch the organizer calendar. Monitor gaps between manual runs and score sources by verified additions. |
| 4. Admission and location | Free and area filters work, with Old Town Clovis, Tower and Downtown among the options. | 147 of 188 local starts lacked a minimum price or explicit free status, including 61 library listings. Show “Check registration” for a library program. Confirm cost before applying Free. |
| 5. Guides and search previews | [Free](https://whatupfresno.com/free) and [lights](https://whatupfresno.com/guide/lights) have initial HTML social titles. ZooLights has structured data. | Build current, date-aware collections and retire stale intros. Coverage needs a broader set of themes. |
| 6. Saving and contributions | Saving ZooLights persisted on [Saved](https://whatupfresno.com/saved). Plan selection, report a change and email draft submission are visible. | Device-local saves leave room for followed venues, changes since last visit, moderated intake and a reviewed email preview. No email was sent. |

The calendar bug is reproducible in both directions. In `apps/web/src/components/CalendarDayTile/CalendarDayTile.tsx`, `inMonth` changes the styling while a zero total always renders the empty state. For unqueried days offer “View January 1” or load the full visible weeks. Add a Dec–Jan regression test comparing a shared date in both grids.

## What was counted

Dec 26, 2026 through Jan 22, 2027 inclusive, Pacific time. We returned 191 unique public IDs, of which 188 have a Fresno or Clovis venue city. HeyFresno returned 357 feed entries, of which 56 have a local date and town in scope. I grouped likely matches by title, performer, venue and date, checking source links and aliases. An overlap means the program appears to be represented. It does not certify every time or ticket option.

| Week starting | Our local starts | Their local feed entries |
| --- | ---: | ---: |
| Dec 26 | 62 | 22 |
| Jan 2 | 67 | 9 |
| Jan 9 | 46 | 18 |
| Jan 16 | 13 | 7 |

These units differ. We have eight ZooLights dates and four Hmong New Year dates where their feed uses one listing each. We have 118 normalized titles, another imperfect measure because different branches and performers can share a title. Compare verified unique programs and available dates separately.

Of their 56 entries, 30 appear covered, six are civic meetings or hearings and **20 are non-civic leads**. Six have clear dated evidence, six are museum exhibitions or theater productions, two are Candlelight concerts also found in Visit Fresno, and six need more checks. No competitor prose, images or feed entries should be imported. The worksheet uses factual identifiers and source links. Its date column can be a feed anchor for an ongoing program.

## Where to find content now

1. **Existing calendars.** Library and Visit Fresno account for 121 of our 188 starts. Library coverage stops Jan 13 and Visit Fresno Jan 12. Both readers use a 30-day horizon. The Dec 15 [run report](../operations/2026-12-15-repairs-and-promotion/REPORT.md) also recorded two incomplete Visit Fresno ranges. The pattern fits the time since the last run and limited lookahead. We cannot attribute each gap without candidate history.
2. **Read-only replay.** In Jan 14–22 we list 19 local starts. The existing library parser accepted 38 distinct occurrence IDs from 263 countywide rows. No event URL matched our published set. Examples include [Jazz Fresno](https://fresnolibrary.libcal.com/event/18062568) and [Introduction to Quilling](https://fresnolibrary.libcal.com/event/18305767). Verify eligibility, branch, cost and registration. Visit Fresno returned 280 normalized results without reported errors, including 67 local rows for these nine days. Five likely match published events, nine are unsupported La Comida repetitions, nine repeat a self-guided activity, two describe the same trivia night and two overlap the comparison. Review the other 40 against prior decisions and organizers.
3. **Dated leads.** [Summer Fox](https://summerfoxbrewing.com/calendar/public-calendar/) lists separate karaoke nights at both branches Dec 26, Clovis bingo Dec 29 and Fresno trivia Dec 30. [Club One](https://www.clubonecasino.com/calendar-event/2027-new-years-eve-in-fresno/) lists Dec 31 from 9 PM to 1 AM. [Coffee Run](https://runsignup.com/Race/CA/Fresno/Thecoffeerun) is Jan 16 at 9 AM. Also verify the two Dec 31 comedy listings in the worksheet. Keep the Fresno Dave & Buster’s comedy show separate from generic national packages until ticket details agree. Check the two published Thursday trivia schedules for holiday exceptions.
4. **Look beyond both feeds.** [Elbow Room](https://www.elbowroomfresno.com/events) lists the Jan 21 High West dinner at 6:30 PM. We already link that calendar for New Year’s. Neither feed contained the dinner. Revisit shared calendar URLs to find new programs alongside updates to known events.
5. **Runs and exhibits.** [Fresno Art Museum](https://www.fresnoartmuseum.org/exhibitions/current-exhibitions) lists three shows through Jan 10. Its Knight Owl end date is June 27, while the comparison says July 18. Verify the closing date with the museum. [Good Company Players](https://www.gcplayers.com/see-a-show/) lists Shrek through Jan 17 and Les Misérables from Jan 22. Use actual bookable slots for performances. An exhibition gets one card with verified opening days. A production gets a date selector. A Fair program keeps independent child events.

## Next three changes, in order

**1. Alert before the calendar thins.** Run a separate read-only daily check against published dates and a small set of approved public sources. Reuse existing parsers with request limits and caching. Save only a report. Show the last verified date per source, next 7/14/28-day totals by city and category, partial responses and a list of confirmed dates missing from our calendar. Flag major rolling sources with under 21 days remaining, then tune by normal cadence. Treat failures as unknown. Test a 45-day lookahead for the two 30-day readers with bounded pagination. Keep Promote All, enrichment, approvals and publication manual.

**2. Check venues once and reconcile every source.** Start with Summer Fox, Elbow Room and Good Company Players. Add race and museum calendars next. Preserve source event IDs, evidence links and last verified time. Dedupe by venue branch, local start, title and ticket identity. Same URL alone would merge different Elbow Room events. Same title alone would merge both karaoke venues. Retain multiple times and exact-date exceptions. Use the organizer for cancellations and admission, the ticket seller for inventory and secondary calendars for discovery. Rank conflicts ahead of routine updates. Suppress prior rejects until material evidence changes.

**3. Put useful plans into the existing list.** Show “Tonight”, “Free with registration”, “Last chance this week” and “More dates” inline when data supports them. Generate a draft weekend plan from approved events, with optional nearby second stops only when end times, travel and eligibility are known. Let people follow a venue locally, surface changes to saved plans and generate a Wednesday digest preview with source links. Require opt-in, unsubscribe and editorial send approval before any mailing.

Measure unique eligible additions per source, days of forward coverage, cancellation lead time, verified price share, duplicate rate, manual minutes per accepted event and saves or calendar exports. First acceptance test — the Jan 14–22 gap triggers before publication runs out, both karaoke locations survive and the two Globetrotters listings link to the existing show.

## Software factory

The Ubuntu parent `/home/ranveer/app` has AGENTS.md with CLAUDE.md and GEMINI.md links. All eight skill manifests match app-level Codex and Claude copies and the checked WSL user copies. They are factory, factory-brief, factory-bug-fix, design-first, factory-check, verify, factory-review and factory-ship. The .factory templates, checklist, results file and helpers exist. Shell syntax passed for sync-agents.sh. In a disposable Git repo, lint-diff flagged a new any and break-check caught the deliberate mutation. I did not rerun setup.

The Windows app directory is a separate location. The eight skills were absent from the Windows skill folders checked and this chat’s automatic catalog. I read the WSL instructions and verify skill directly. Use the Ubuntu workspace for this project and check skill discovery in the intended client. If using Windows-native Codex, add a deliberate bridge for the eight skills while preserving existing personal rules. The WSL .factory and .agents/skills directories are mode 777. Restrict writes to the owner if shared writes are unnecessary. I left configuration unchanged.
