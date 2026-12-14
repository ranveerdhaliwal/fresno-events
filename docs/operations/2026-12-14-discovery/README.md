# Discovery follow-up · December 14, 2026

The receipt records the reviewed batch and the seven explicit holds. The comparison reads the holds as editorial notes. Release a hold only after confirming the missing detail. This never writes to the database.

Full manual Promote All includes the comparison in the quality JSON. To refresh only the audit, use the normal development review configuration and run `node scripts/review-event-quality.mjs --coverage --out=/tmp/quality.json`. Keep the report directory private. A missing or unknown report cannot establish completeness. Check linked date conflicts first, followed by changed rows and the next fortnight. Verify ticket identity, branch, time and status with the organizer. A cancelled feed entry, a missing ID or a fuzzy title match alone never authorizes an update.

The cache contains a single last successful projection of feed facts with its ETag and hash. A schema failure, stale feed or large count change retains the previous snapshot. Review the new data independently before moving an obsolete cache file aside. Published scheduled events are compared across dates, and candidate history includes all statuses from the preceding year forward. Additional civic meetings and late-season items are separate from near-term leads.
