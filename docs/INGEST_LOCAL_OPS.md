# Ingest local ops — master guide

**Use this when Cloudflare Workers free tier cannot run the full pipeline.** Local `wrangler dev` has no ~50 subrequest cap and no cron CPU wall; it still writes to **cloud-dev Supabase** when `DEV_TARGET=cloud-dev`.

Related: [INGEST.md](INGEST.md) · [INGEST_TESTING.md](INGEST_TESTING.md) · [DATABASE_ACCESS.md](DATABASE_ACCESS.md)

---

## Cloud Workers free tier — what we can and cannot fix

| Limit | Free tier | In-repo mitigations | Still broken on cloud |
| --- | --- | --- | --- |
| **~50 external subrequests** per invocation | Hard cap | TM page cap (5), compact occurrence fetch (40+ events), skip published-event sync, batch caps | **venue-ingest** (12 venues × scrape + detail + enrich) blows the budget |
| **CPU / wall time** on cron | ~few seconds effective | None for full pipeline | Cron dies mid–Big Fresno Fair; `ingest_runs` stuck `running` |
| **Stale cron schedule** | Dashboard may differ from `wrangler.toml` | Redeploy `wrangler deploy --env dev` | Observed `0 */4 * * *` instead of Mon/Thu `0 14 * * 1,4` |
| **Cadence planner** on old deploys | — | Current code uses `force: true` in `runScheduledIngest` | Old deploy logs “No sources due or runnable” |

**Verdict:** Ticketmaster-only `/trigger` can work on cloud **after** subrequest-budget deploy. **Full promote + enrich + detail backfill cannot reliably run on free tier.** Run locally; optionally **disable ingest crons** in Cloudflare dashboard to avoid partial/failed runs.

**Workers Paid ($5/mo):** raises subrequest/CPU limits — only upgrade path if you want cloud cron again without splitting jobs.

**Do not use** `db:push-cloud-dev` after a local run unless you intentionally want to **replace** cloud tables from local Docker. With `pnpm env:cloud-dev`, local ingest writes **directly** to cloud-dev Postgres — no push step.

---

## One-time setup

```bash
pnpm install
pnpm env:cloud-dev          # DEV_TARGET=cloud-dev in dev-target.env
pnpm env:status             # SUPABASE_URL → *.supabase.co
```

Secrets live in `dev-target.env` (gitignored). Regenerate worker env after edits: `pnpm env:cloud-dev`.

**AI enrichment locally:** `pnpm env:cloud-dev` sets `APP_ENV=dev` in `.dev.vars`. Local `wrangler dev --local` cannot call the Workers AI binding — ensure `GEMINI_API_KEY` is set in `dev-target.env` (code prefers Gemini when `APP_ENV=dev` + key). Use `--no-enrich` on promote steps, then `pnpm ingest:enrich --all` once at the end.

**AI billing or backend failure:** enrichment stops a batch after the first failed model response; the CLI exits non-zero instead of retrying the same row without progress. The full workflow continues exclusions, address checks, relink/orphan previews, and the quality report, and still reports the incomplete run. Candidates stay queued. After restoring the provider, start the ingest worker and run `pnpm ingest:enrich --all`, then repeat the quality audit and manual review. November 6 evidence: [run review](operations/2026-11-06-promotion-review/REPORT.md).

---

## Standard pipeline (Mon/Thu or after a gap)

**Terminal 1 — keep running:**

```bash
pnpm ingest:dev
```

**Terminal 2 — API (needed for orphan cleanup step 8):** start once before that step, or keep it running:

```bash
pnpm dev:api
```

**Terminal 2 (or 3) — run in order:**

| Step | Command | What it does |
| --- | --- | --- |
| 0 | `pnpm env:status` | Confirm `DEV_TARGET=cloud-dev` and Supabase URL |
| 1 | `pnpm ingest:promote --source=ticketmaster --no-enrich` | TM Discovery API → `event_candidates` |
| 2 | `pnpm ingest:promote --source=venunite --no-enrich` | VenuNite API → candidates |
| 3 | `pnpm ingest:promote-all --venues-only --no-enrich` | All 15 registered venue/source modules (scrape + in-venue detail) |
| 4 | `pnpm ingest:post-promote` | Detail backfill + enrich + **reject-exclusions** + venue addresses |
| 5 | `pnpm ingest:relink --dry-run` | Preview `occurrence_key` / cross-source duplicate links; apply only a reviewed plan |
| 6 | Orphan cleanup — preview (requires `pnpm dev:api`) | Inspect duplicate **published** `events` rows; deletion requires explicit reviewed scope |

**Shortcut:** `pnpm ingest:post-promote` replaces old steps 4–6 (detail / enrich / addresses) in one command. **Shortcut for full run:** `pnpm ingest:promote-all` (or `pnpm ingest:scheduled-local`) runs steps 1–6 plus the coordinate/series/duplicate quality report.

**Do not skip `--no-enrich` on promote steps** — run enrichment once via `ingest:post-promote` so Gemini is used instead of broken local Workers AI.

**Step 6 — orphan cleanup (pick one):**

```bash
# CLI (preview)
curl -X POST "http://127.0.0.1:8790/review/ops/published-orphan-cleanup?dry_run=true" \
  -H "x-admin-token: $ADMIN_REVIEW_TOKEN"

# CLI (apply)
curl -X POST "http://127.0.0.1:8790/review/ops/published-orphan-cleanup" \
  -H "x-admin-token: $ADMIN_REVIEW_TOKEN"
```

Or in **`/admin` → Queue maintenance → Published orphan cleanup** → **Preview**, then **Clean up**.

Run step 5 after every full promote (re-promote alone does not refresh stale `occurrence_id` on existing rows). Run step 6 after relink and **before** bulk approve when sources were approved in different orders — otherwise pre-approve audit may flag `published_content_duplicate`. See [CROSS_SOURCE_DEDUPE.md](CROSS_SOURCE_DEDUPE.md).

**Then:** agent audit + summary (see **Cursor review** below) → **user confirms** → `pnpm review:bulk-approve` → `pnpm review:bulk-approve-changes` if `needs_changes` > 0.

### Manual promotion with chat enrichment

`pnpm ingest:promote-all` and `pnpm ingest:promote-all --chat-enrich` run collection, details, exclusions and quality checks with external text models disabled on an isolated local ingest worker. Use `--worker-enrich` to select the configured worker provider for a manual run. The scheduled-local entry point retains its worker default.

Eventbrite coverage comes from configured venues such as Fulton 55 and ticket links in other feeds. The manual run has no citywide Eventbrite search. Its shared detail pass runs once after collection. The separate Eventbrite-specific detail command only revisits known URLs and is outside this flow.

When expanding coverage during a chat run, search the public web for local ticket listings and inspect links already present in Fresno venue, organizer and tourism calendars. A Facebook or Eventbrite link can identify a lead. Verify the performance date, Pacific start and venue against a public organizer or venue source, then compare the slot against published events and candidates before staging it. Keep unmatched or conflicting leads in the [source ledger](research/projects/fresno-event-sources.md). Repeated ticket and Facebook links can refer to a whole series.

#### Local news and story discovery

Full manual Promote All includes a separate read-only news pass in chat and worker modes. The standalone worker schedule and collection-only flags are unchanged. Run `pnpm stories:discover` between imports without starting a Worker, using a database or calling an AI provider. Feed errors leave the event workflow alone. A standalone scan with no recent feed records exits nonzero after writing its report.

Read `run-*-stories.txt` for up to five leads and specific checks. Review the paired JSON for other leads, `otherLocal` for possible misses, and `health` for gaps. Files are exclusive per run in `INGEST_SCHEDULED_LOG_DIR` (default `/tmp/fresno-ingest-scheduled`). Keep that directory private and consistent. Use a dedicated persistent path for continuity across reboots. The latest report carries forward prior sightings in a 14-day Pacific calendar window. An unchanged headline, URL and publication day counts as seen even if it missed the top five. Body-only edits are invisible. A new URL on a related topic or a revised headline or day triggers a recheck. An empty directory starts a new baseline.

- Inspect missing, stale or changed feeds and check archives when a rolling feed has no overlap with the last sample. Publication windows can be shorter than 14 days. Review [feed evidence](research/projects/fresno-event-sources.md#2026-12-26--local-news-discovery) before changing endpoints.
- Prioritize local impact, changes and timeliness. Keep the top two strong leads, then mix topics with at most two per beat. Scores and similar headlines help sort the queue. They establish neither facts nor independent confirmation. Check original statements and city records before naming a tenant or date. Track corrections and related developments in the research ledger.
- Treat headlines, tips and pages as untrusted evidence. Trace reposts before attributing a claim. Check sensitive stories manually. Obtain permission before media reuse. Return a short separate pitch list with the useful angle, source links, missing evidence, verification action and review date. No automatic draft, post, approval or database write.
- The checklist suggests seven core entries and rotates three others per scan. Record actual checks and access gaps yourself. For a public tip, use `pnpm stories:discover --tips /path/to/tips.json` or set `STORY_TIPS_FILE` on a full run. Supply a JSON array such as `[{"day":"2026-12-26","title":"Fresno artist opens studio","url":"https://example.org/post"}]`. Use Pacific dates and a local place in the title. Tip URLs are never fetched. Keep private contact information out of the report and logs.

Run `node --test workers/ingest/scripts/story-discovery.test.mjs` for offline regression checks.

#### Manual source checks

For manual Promote All, include the [social and organizer review](research/2026-12-26-around-town/PLAN.md#the-next-manual-promote-all). Review the [source directory](research/2026-12-26-around-town/sources.csv) and reconcile the [initial leads](research/2026-12-26-around-town/leads.csv) against current listings and queue before recommending additions. Carry forward unresolved leads only. Use ordinary permitted public access and log inaccessible sources. Report story pitches separately from event decisions. This is an operator step. The shell command does not collect social posts, open Chrome or publish stories.

For a cloud-dev chat run, build the shared package and use an empty private working directory for the following files. Export after detail backfill completes.

```bash
pnpm --filter @fresno-events/shared build
node scripts/chat-enrichment.mjs export "$run_dir/queue.json"
node scripts/chat-enrichment.mjs check "$run_dir/decisions.json"
node scripts/chat-enrichment.mjs apply "$run_dir/decisions.json"
```

Between export and check, read the source fields in chat and prepare a JSON array with one entry per reviewed occurrence. Include the exported `id` and `updated_at`, a supported `category`, `tags` array, integer `priority` from 0 to 5, `confidence` from 0 to 1, and a short evidence-based `reason`. Optional `cleaned_title` corrects a sourced title. Set `ready` to true when an awaiting row has finished enrichment and can enter editorial review. Keep explicit approval, update, rejection and hold recommendations in a separate packet. Compare recurring occurrences by local time, venue, admission and source text before sharing an annotation. Check the post-import quality and pre-approval audit against the exact proposed approval IDs.

### Scheduled-local entry point

Runs the full table above plus the saved event-quality audit, starts ingest + API workers if needed, and writes a **Cursor review manifest** next to the log:

```bash
pnpm ingest:scheduled-local
# Log:     /tmp/fresno-ingest-scheduled/run-<stamp>.log
# Review:  /tmp/fresno-ingest-scheduled/run-<stamp>-cursor-review.txt
```

**Maintenance safety (steps 7–8):**

| Step | Preview | Apply |
| --- | --- | --- |
| Relink | `pnpm ingest:relink --dry-run` | Default: skipped. Opt in only after reviewing proposed IDs with `INGEST_SCHEDULED_APPLY_RELINK=1` |
| Orphan cleanup | `pnpm review:orphan-cleanup --dry-run` | Default: skipped. Reviewed opt-in `INGEST_SCHEDULED_APPLY_ORPHANS=1`; deletion cap still applies |

Skip maintenance: `INGEST_SCHEDULED_SKIP_MAINTENANCE=1 pnpm ingest:scheduled-local`

The script exits non-zero if maintenance preview/apply fails, or if a promote source FAILed (e.g. Rainbow 0 events) — post-promote and relink still run so the rest of the queue is ready.

---

## Cursor review (instead of only `/admin`)

After ingest finishes, use **Cursor Agent** (or any model with Supabase MCP + shell) to vet the queue before bulk approve.

**Prerequisites:** `pnpm env:cloud-dev`, `pnpm ingest:dev` on `:8788`, `pnpm dev:api` on `:8790` for audit endpoints.

### Agent runbook (copy-paste for lesser models)

**1. Confirm target**

```bash
pnpm env:status   # DEV_TARGET=cloud-dev, SUPABASE_URL → *.supabase.co
```

**2. Queue snapshot** (Supabase MCP `execute_sql` on cloud-dev)

```sql
SELECT status, count(*)::int AS n FROM event_candidates GROUP BY 1 ORDER BY 1;
SELECT source, count(*)::int AS n FROM event_candidates WHERE status = 'pending_review' GROUP BY 1 ORDER BY n DESC;
```

**3. Auto-reject known exclusions** (also runs inside `ingest:post-promote`)

```bash
pnpm review:reject-exclusions          # dry-run
pnpm review:reject-exclusions --apply  # Go Bulldogs away games, Shen Yun, …
```

**4. Relink** (if not already run via `ingest:scheduled-local`)

```bash
pnpm ingest:relink --dry-run   # errors must be 0
# Inspect proposed status/identity changes, especially held Fair performances.
# Apply only an explicitly reviewed scope; the full workflow previews by default.
```

**5. Spot-check pending rows** — flag and manually reject when needed:

```sql
-- Exact dupes (same title + venue + start)
SELECT normalized_event->>'title', normalized_event->>'venueName',
       normalized_event->>'startTs', count(*)::int
FROM event_candidates WHERE status = 'pending_review'
GROUP BY 1,2,3 HAVING count(*) > 1;

-- Cross-source dupes still both pending (example: bodie TM + Strummers)
SELECT id, source, normalized_event->>'title', canonical_candidate_id
FROM event_candidates
WHERE status = 'pending_review'
  AND occurrence_id IN (
    SELECT occurrence_id FROM event_candidates
    WHERE status = 'pending_review' GROUP BY 1 HAVING count(*) > 1
  );

-- Bad venue fields (phone as venue, city-only)
SELECT id, source, normalized_event->>'title', normalized_event->>'venueName'
FROM event_candidates
WHERE status = 'pending_review'
  AND (normalized_event->>'venueName' ~ '^[0-9]{3}-' OR normalized_event->>'venueName' IN ('Clovis', 'Fresno'));

-- Series siblings with leading-year title drift ("2026 Foo" vs "Foo")
SELECT series_id,
       array_agg(DISTINCT title ORDER BY title) AS titles,
       count(*)::int AS n
FROM events
WHERE series_id IS NOT NULL
GROUP BY series_id
HAVING count(DISTINCT title) > 1
   AND bool_or(title ~ '^(19|20)[0-9]{2} ');
-- If any rows: prefer the title without the year; UPDATE events SET title = regexp_replace(title, '^(19|20)[0-9]{2}\s+', '')
-- WHERE series_id = '…' AND title ~ '^(19|20)[0-9]{2}\s+'; (enrichment also strips this going forward).
```

**Reject duplicates:** keep higher-priority source (Ticketmaster / venue scrape over Visit Fresno / VenuNite). Use `/admin` or `POST /review/candidates/bulk-reject`.

**6. Pre-approve audit** (must pass before bulk approve)

```bash
curl -fsS "http://127.0.0.1:8790/review/candidates/pre-approve-audit" \
  -H "Authorization: Bearer $ADMIN_REVIEW_TOKEN"
# Expect: ok:true, issues: [] (or only warnings you accept)
```

**7. Report to user (do not approve yet)**

Summarize: `pending_review` / `needs_changes` counts by source, pre-approve-audit errors/warnings, dupes flagged in step 5, anything rejected or skipped. **Wait for explicit user OK before step 8.**

For the monthly coverage check, compare the next month of public listings and pending candidates with the local visitor bureau’s seasonal guides and the organizers’ calendars. Check recurring citywide traditions before opening night. For a missing headliner, record whether collection missed it, review blocked it, or a low priority buried an existing publication. Recheck older high-impact candidates as well as this run’s additions.

Lead the review summary with the newly active occurrence count, approval and update recommendations, rejections, and checks still needed. Name the major events and date ranges. Count repeated dates separately and identify older events that became ready. Group unresolved cases by the next action, such as linking a duplicate, verifying a venue, or confirming the holiday schedule. Check the public monthly order after editorial changes.

**8. Bulk approve** (only after user confirms)

```bash
pnpm review:bulk-approve
```

**9. Approve re-scrape updates** (when `needs_changes` > 0)

```bash
pnpm review:bulk-approve-changes --dry-run
pnpm review:bulk-approve-changes
```

**10. Priority sanity check** (cloud-dev requires `--allow-remote`)

```bash
pnpm priority:rerank -- --allow-remote          # dry-run
pnpm priority:rerank -- --allow-remote --apply  # fix Strummers P2→P4, arena P1→P2, etc.
```

**Known acceptable gaps (do not block approve):**

- P5 recurring listings (trivia, karaoke, farmers markets) often lack price/image — OK
- Visit Fresno scavenger-hunt series (one row per day) — OK
- Go Bulldogs home games may lack price until ticket link exists — OK
- Civic Academy rows may have phone-as-venue from Visit Fresno feed — fix later or approve with note

**Reject / fix before approve:**

- Go Bulldogs **away** games (`Sport at Opponent`) — auto via `review:reject-exclusions`
- Two `pending_review` rows for same show night after relink — reject the weaker source
- `pre-approve-audit` blocking issues (slug collision, published duplicate)

---

**After `pnpm ingest:scheduled-local` — read the review manifest first:**

> Open `/tmp/fresno-ingest-scheduled/run-<stamp>-cursor-review.txt` and the matching `.log`. For each `>>>` step, confirm preflight/validation ok, post-promote completed (including reject-exclusions), relink `errors=0`, orphan `wouldDelete` matches expectations (and is under the max), no `ingest_runs` stuck `running`. Then follow the **Agent runbook** above. If maintenance and queue look good, run `pnpm review:bulk-approve` and `pnpm review:bulk-approve-changes` if needed.

**Manual pipeline — example prompt:**

> Run the Agent runbook in INGEST_LOCAL_OPS.md: queue snapshot, reject-exclusions, relink if needed, spot-check dupes, pre-approve-audit, then bulk-approve (and bulk-approve-changes if needed).

The agent can run the same SQL/API steps as this doc; you stay in one thread instead of clicking through 180+ rows in `/admin`.

**When to use `/admin` instead:** spot-check UI, edit a single row, or approve a subset with human eyes on cards/map pins.

### Optional: Cursor SDK after ingest (Mac mini)

You *can* chain review after `ingest:scheduled-local` with the [Cursor SDK](https://cursor.com/docs/sdk) (`Agent.prompt` + `CURSOR_API_KEY`). Example shape:

```typescript
// scripts/ingest-review-agent.example.mts — not wired by default
import { Agent } from "@cursor/sdk";

const result = await Agent.prompt(
  `Repo: fresno-events. DEV_TARGET=cloud-dev. Query pending_review via Supabase MCP or psql. ` +
    `Reject Go Bulldogs away games (venue ends with ", CA"). Fix home games to Bulldog Soccer Stadium. ` +
    `If queue looks good, run pnpm review:bulk-approve.`,
  { apiKey: process.env.CURSOR_API_KEY!, local: { cwd: process.cwd() } }
);
```

**Worth it now?** Probably **not yet** — adds API cost, needs Supabase MCP or SQL credentials in the agent environment, and unattended bulk-approve is risky. **Better for now:** `launchd` runs ingest only; you (or a manual Cursor chat) vet before approve. Revisit SDK when the queue rules are stable enough to codify in a fixed prompt.

---

## Scheduling (Mac mini 24/7)

Cloudflare cron is **not required**. Cursor does **not** replace a system scheduler for local ingest.

| Approach | Cursor app open? | Missed run behavior |
| --- | --- | --- |
| **macOS `launchd` / `cron`** (recommended) | No | Runs on schedule; logs to `/tmp/fresno-ingest.log` |
| **GitHub Actions `schedule`** | No | Runs in CI VM; needs repo secrets |
| **Cursor Automations** (cloud agent) | No | Cloud VM on schedule; secrets in automation UI; fragile for 30–60 min ingest |
| **Cursor local agent** | Yes (or headless SDK) | Manual — **no “catch up when Cursor opens”** for missed cron |

### Recommended: Mac mini `launchd` (Mon & Thu 6:15am PT)

```xml
<!-- ~/Library/LaunchAgents/com.whatupfresno.ingest.plist -->
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>com.whatupfresno.ingest</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/bash</string>
    <string>-lc</string>
    <string>cd /path/to/fresno-events && /usr/bin/flock -n /tmp/fresno-ingest.lock pnpm ingest:scheduled-local</string>
  </array>
  <key>StartCalendarInterval</key>
  <array>
    <dict><key>Weekday</key><integer>1</integer><key>Hour</key><integer>6</integer><key>Minute</key><integer>15</integer></dict>
    <dict><key>Weekday</key><integer>4</integer><key>Hour</key><integer>6</integer><key>Minute</key><integer>15</integer></dict>
  </array>
  <key>StandardOutPath</key><string>/tmp/fresno-ingest.log</string>
  <key>StandardErrorPath</key><string>/tmp/fresno-ingest.log</string>
</dict>
</plist>
```

Load: `launchctl load ~/Library/LaunchAgents/com.whatupfresno.ingest.plist`

**Optional follow-up:** a second `launchd` job 30–60 minutes later that opens Cursor CLI / runs a short Agent prompt to vet + `pnpm review:bulk-approve` — only if you automate secrets and accept unattended approve.

### Cursor Automations (cloud)

[Cursor Automations](https://cursor.com/docs) can run a **scheduled cloud agent** on Mon/Thu even when the IDE is closed. Downsides for ingest: `dev-target.env` is gitignored (secrets must live in automation env), long runtime, no local `wrangler --local`. Better for “run tests / triage PR” than full promote. Use **Mac `launchd` + `ingest:scheduled-local`** for this repo.

### A. WSL / Linux `cron` (simple)

| Command | When |
| --- | --- |
| `pnpm ingest:preflight --source=<key>` | Dry-run before first time on a source |
| `pnpm ingest:preflight-all` | Dry-run all venues |
| `pnpm ingest:relink` | After full promote — recompute occurrence keys and cross-source links (step 7; `--dry-run` first) |
| `pnpm review:orphan-cleanup` | Published orphan cleanup — `--dry-run` first; wired into `ingest:scheduled-local` |
| `pnpm review:reject-exclusions` | Auto-reject away games / Shen Yun — also inside `ingest:post-promote` |
| `pnpm eventbrite:detail --limit=10` | Eventbrite URL rows still missing detail |
| `pnpm priority:rerank -- --apply` | Recompute display priority on candidates/events |
| `pnpm review:bulk-approve` | After Cursor or `/admin` vetting — approve all remaining pending |
| `pnpm review:bulk-approve-changes` | Approve all `needs_changes` after re-scrape updates |

### Single venue

```bash
pnpm ingest:promote --source=strummers
pnpm ingest:sources    # list keys
```

---

## Environment targets

| `DEV_TARGET` | Ingest writes to | Push/pull |
| --- | --- | --- |
| `local` | Docker Postgres | `db:push-cloud-dev` after local approve |
| `cloud-dev` | **what-up-fresno-dev** (live site DB) | Usually neither — writes are live |
| `cloud-prod` | prod (avoid unless intentional) | — |

Switch: `pnpm env:local` | `pnpm env:cloud-dev` — restart `pnpm ingest:dev` and `pnpm dev:api`.

---

## Scheduling locally (legacy cron one-liner)

### A. WSL / Linux `cron` (simple)

```cron
# Mon & Thu 6:15am Pacific — full cloud-dev refresh
15 6 * * 1,4 cd /home/ranveer/app/fresno-events && /usr/bin/flock -n /tmp/fresno-ingest.lock bash scripts/ingest-scheduled-local.sh >> /tmp/fresno-ingest.log 2>&1
```

Use `CRON_TZ=America/Los_Angeles` if your cron daemon supports it, or convert to UTC (13:15 or 14:15 UTC depending on DST).

### B. GitHub Actions `schedule` (machine always off locally)

Add a workflow that runs on `schedule:` + `workflow_dispatch:`, checks out repo, loads secrets (`DEV_TARGET`, Supabase keys, API keys), starts ingest worker in background, runs `scripts/ingest-scheduled-local.sh`. Needs repo secrets and ~30–60 min job timeout.

### C. Manual

Run the terminal-2 table twice weekly when you remember.

---

## Health checks after a run

```bash
# Cloud dev SQL (Supabase MCP or dashboard)
SELECT status, count(*) FROM event_candidates GROUP BY 1;
SELECT source, started_at, status, events_found FROM ingest_runs ORDER BY started_at DESC LIMIT 10;
```

```bash
# Orphan cleanup should be clean before bulk approve (API on :8790)
curl -X POST "http://127.0.0.1:8790/review/ops/published-orphan-cleanup?dry_run=true" \
  -H "x-admin-token: $ADMIN_REVIEW_TOKEN"
# Expect: wouldDelete: 0
```

Expect: `pending_review` > 0 after enrich; no long-lived `ingest_runs.status = 'running'`; relink `errors: 0`; orphan preview `wouldDelete: 0` (or apply cleanup until it is).

---

## Cloud ingest worker (optional / TM-only)

If subrequest-budget code is deployed, manual cloud trigger works for TM alone:

```bash
curl -H "Authorization: Bearer $ADMIN_REVIEW_TOKEN" \
  "https://fresno-events-ingest-dev.mythlegendx.workers.dev/trigger?source=ticketmaster&force=true"
```

Do **not** rely on this for `promote-all` on free tier.


## Full promote workflow (October 29, 2026)

`pnpm ingest:promote-all` now runs the complete scheduled pipeline: Ticketmaster,
VenuNite, every enabled venue, detail retrieval, AI enrichment, exclusions, address
normalization, occurrence/series relink preview, orphan preview, and a saved
`run-<timestamp>-quality.json` report. `--venues-only --no-enrich` is the internal
collection pass; the historical leading `--no-enrich` remains collection-only.
Other collection flags require `--venues-only`; unsupported full-run flags fail
before collection. The script never bulk approves events.

The quality report pages the entire database and checks pending and published
records for duplicate title/venue/start, recurring events without a series,
missing/invalid/out-of-area coordinates, copied fallback pins, possible doors/show time pairs across sources, missing physical
venues, and inverted end times. It also includes the existing geocode preview
and pre-approval audit. Coordinates already present are checked too; the geocode
backfill alone only finds missing coordinates. Review flagged rows against exact
street addresses and primary sources; a geocode preview is not a verified pin.
The API pre-approval audit now pages all published events rather than relying on
a requested limit above Supabase's response cap.

Broad relink and orphan operations are previews by default. After reviewing their
specific proposed changes, an operator may opt into applying with
`INGEST_SCHEDULED_APPLY_RELINK=1` and/or `INGEST_SCHEDULED_APPLY_ORPHANS=1`.
The orphan deletion cap still applies. An error-free preview only confirms that
the operation ran; it does not establish that every proposed grouping or deletion
is correct. Preserve separate performances, stage/time identity, held statuses,
and the distinction between the annual Big Fresno Fair and year-round Fresno
Fairgrounds parent. Link a reviewed duplicate to its canonical entry instead of
publishing another copy. Existing session authorization may approve an explicit
reviewed batch without asking for permission again.

For a read-only report against the deployed cloud-dev API (with the repo's current
API database credentials), run:

```bash
REVIEW_API_ORIGIN=https://api.whatupfresno.com node scripts/review-event-quality.mjs --out=/tmp/fresno-quality.json
```

The October 29 decision journal, source ledger, 122-ID scope, and held records are
in `docs/operations/2026-10-29-approval-workflow-review/`.


### Fair performance identities and annual rollover

The Fair source queries the current/upcoming annual season plus rolling 180-day Fairgrounds months. Every occurrence uses `venue:big-fresno-fair:<provider-id>:<local-date>:time-<UTC-HHMM>`; a single-show day uses the same format as a multi-show day. Do not collapse Fair performances on a shared artist, landing-page URL, calendar day, or festival parent. Annual performances belong to `series:bigfresnofair:YYYY`; year-round grounds events belong to `series:fresno-fairgrounds`.

The verified season map currently covers 2026 and 2027. Before later seasons, verify official opening/closing dates and extend the map; unknown boundaries require manual review. A rescheduled start produces a different identity and needs explicit review against the previous publication. Do not blindly migrate or revive the 431 expired Fair candidates rejected in November 2026.

Use the [November 8 audit](operations/2026-11-08-promotion-audit/REPORT.md) for cutover evidence and remaining source conflicts. Run shared builds/tests before starting collection: rebuilding watched shared output during a request can reload Wrangler and interrupt it. After a reload, wait for stable health and retry only the failed source; finish detail/exclusion/address checks and regenerate the quality report. Restore AI credits before retrying a provider-budget failure.

### Manual decision packet and organizer follow-up

A full chat-mode run now writes a sibling run-*-organizers.json file in the log directory. It reads four public organizer websites, never a signed-in browser. Check empty and failed sources. Treat closures as exclusions or corrections. Reconcile timed leads with the current full active queue, the scheduled calendar, aliases, pins and nearby times. Never report raw totals as new events. Continue with the [manual source rotation](research/2026-12-26-around-town/PLAN.md#the-next-manual-promote-all) even on partial failures.

Make the editorial decision for each candidate, including previously annotated or unresolved rows. Use the current full private snapshot with id, status, updated_at, normalized_event, matched_event_id, canonical_candidate_id and detail_status. Keep the smaller chat enrichment export separate. Write a JSON array with id, updated_at, action and reason per row. Choose Add, Correct, Update, Link, Reject, Keep, Skip or Expire. Each skip needs a concrete next check. Record corrections separately from ready additions. Never use a blanket approval to process this report.

```bash
node scripts/decision-packet.mjs "$run_dir/full-active.json" "$run_dir/editorial-decisions.json" "$run_dir/review-packet.json"
```

This offline check fails for missing, repeated or stale decisions and unsafe additions. It separates started occurrences, including any still under way. Check end times before closing anything. Present the proposed additions, updates and rejections first, then duplicates, corrections, skipped listings and expired starts. Re-run with a fresh snapshot and new output path before any authorized batch, including the normal publication and quality checks. The command performs no database writes.
