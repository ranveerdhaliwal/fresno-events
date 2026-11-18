# November 17 cloud-dev promotion

Collected 237 Ticketmaster, 37 VenuNite and 783 venue-source records. Across source audits there were 311 new candidates and 53 changed listings. The 311 new candidates ended in 107 pending review, 169 awaiting enrichment, 20 duplicates and 15 rejected. Four new Hmong New Year dates are queued separately. The local `new-candidates.csv` contains one row per new ID with status and selected quality flags.

Detail backfill completed 135 rows across 68 URLs. Gemini returned HTTP 402 for depleted prepaid credits. VenuNite returned partial coverage (HTTP 403). The Convention Center legacy parser produced zero after its source moved. See the [source ledger](../../research/projects/fresno-event-sources.md).

Final pre-approve audit found zero errors and two AI warnings. The whole queue has 333 pending review, 103 needing changes and 212 awaiting enrichment. Quality inspection reported 34 possible duplicate groups, 28 series gaps, 12 suspicious shared pins and nine possible doors/show pairs. Orphan preview found zero deletions. Relink preview proposed 1,268 updates.

Pacific time conversion previously searched a 52-hour window minute by minute. The revised parser tests the applicable Pacific offsets and verifies the resulting wall time. An isolated sample of 36 inputs agreed with the old implementation and took 0.5 ms versus 2.15 seconds. In subsequent live preflights, Library collection took 1.15 seconds versus 20.12 seconds during promotion (115 raw events each), and Visit Fresno County took 3.50 seconds versus 55.03 seconds (344 raw each). Network timings vary and preflight omits later publication stages. These are collector timings, not full-job speedups.

The quality audit now requests only the statuses it inspects. Against the same cloud-dev data it downloaded 648 candidate rows instead of 5,625 and produced identical individual issue, duplicate, series, pin and doors/show findings.

Implementation SHA-256 hashes for the tested version:

- `workers/ingest/src/lib/pacific-instant.utils.ts` e13766d0d2262acbb1dabc974b5b4679d5cad8225087a66919080efb1cea80e8
- `scripts/review-event-quality.mjs` 91a9b4bb14364593a0d3515d6177247822a92fb9faf34833018ccec112f21d31
