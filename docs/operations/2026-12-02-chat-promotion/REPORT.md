# December 2 cloud-dev promotion

The source audits recorded 405 new candidates and 30 changed candidates. Of the new records, 359 entered the active queue, 21 were linked as duplicates, and 25 were rejected by existing ingest rules. Collection refreshed metadata on previously published records through its standard source-sync path.

The full active queue contained 1,009 candidates. Chat enrichment wrote 607 version-guarded candidate annotations across 315 source/title/venue combinations. Independent readback verified all 607 notes, categories, tags and confidence values. There were 439 category changes. Of the 629 current or upcoming candidates, 22 already carried AI notes. The 380 expired queue items were retained for closure review, including all 35 rows still awaiting enrichment.

## Editorial decisions

The [review packet](review-decisions.jsonl) contains each active candidate ID, current row version, new-this-run flag, local time, source link, publication match and recommendation. There are 271 recommended new publications, 18 updates to existing events, 75 rejections, 258 fixes or verification holds, seven Fair occurrences and 380 expired items. Recheck the row version and local time at execution. Today's 359 newly collected active candidates break down into 199 recommended approvals, 38 rejections, 121 fixes or verification holds and one Fair event.

The published-slug conflict for Marcus King Band is held for linking against its existing December 4 publication. The other large holds and rejection reasons include incorrect daily expansion, conflicting door and show times, unknown venue addresses and duplicate cross-source programs. The Fair's revised source text resolves the former Fan-Verse date disagreement. Preserve both days and their differing closing times. Keep Hmong New Year's four days separate, and keep the October 2027 Seniors' Day child under the 2027 Fair series.

## Run verification

Ticketmaster returned 241 records, VenuNite 43 and the venue run 819. VenuNite returned HTTP 403 on page three and remains enabled. The Convention Center legacy source returned zero, causing the venue check to report failure. Detail backfill completed 150 candidates across 56 URLs. All three of today's ingest run records reached terminal states. Two older venue-ingest rows started June 21 still have database status running.

The final audit scanned 1,009 candidates and 2,271 scheduled events. It found 40 duplicate groups, 29 series gaps, 13 shared-pin groups, nine potential doors/show pairs and six tourism date ranges for verification. The pre-approval API reported one published-slug error and zero warnings. No recommended approval or update ID was flagged by that audit. No editorial approval or rejection batch was executed. Relink and orphan cleanup ran in preview mode.

Manual promotion defaults to chat enrichment. The explicit worker option retains the configured model backend. Six concurrent, version-guarded metadata writers applied this batch with zero conflicts or errors. The ingest typecheck, 453 ingest tests and 16 promotion, maintenance and quality tests passed locally.

## Authorized decisions applied December 2

Verified by reading back all 1,009 packet candidate IDs after publication. Cloud-dev recorded 271 approved candidates, 18 approved updates on their original event IDs, 75 rejections and 380 expired candidate closures. All 265 held rows retained their original status and publication match. The 289 publication IDs were distinct and scheduled. The deployed publisher omitted occurrence keys on 281 events. These were filled only where the key was empty, and all 289 keys were checked against the reviewed event data. [Candidate and publication ID receipts](applied-decisions.jsonl)

The subsequent Convention Center preflight surfaced a time conflict on the approved December 12 Minnesota Northern Lights game. The tourism record gives 7:05 PM and the venue calendar gives 6:05 PM. Confirm puck drop with the organizer before updating the existing Selland Arena listing. [Tourism listing](https://www.visitfresnocounty.org/event/minnesota-northern-lights-at-fresno-falcons/9673/) and [venue schedule](https://www.eventsfresno.com/events)
