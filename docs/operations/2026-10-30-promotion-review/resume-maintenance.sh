#!/usr/bin/env bash
# Resume only the interrupted address and read-only maintenance stages.
set -euo pipefail
REPO_ROOT=/home/ranveer/app/fresno-events
LOG_DIR=/tmp/fresno-promote-20261030
STAMP=20261030-resumed-maintenance
LOG="$LOG_DIR/recovery.log"
SCHEDULED_REVIEW_STEPS=()
export INGEST_SCHEDULED_APPLY_RELINK=0 INGEST_SCHEDULED_APPLY_ORPHANS=0
scheduled_record_step(){ SCHEDULED_REVIEW_STEPS+=("$1|$2|${3:-}"); }
source "$REPO_ROOT/scripts/ingest-lib.sh"
source "$REPO_ROOT/scripts/ingest-scheduled-maintenance.sh"
ingest_wait_for_worker_ready 8788
if bash "$REPO_ROOT/scripts/backfill-venue-addresses.sh"; then
 scheduled_record_step address-backfill ok 'resumed after watcher reload'
else
 scheduled_record_step address-backfill failed 'inspect response'; exit 1
fi
scheduled_run_relink_maintenance || true
scheduled_run_orphan_maintenance || true
if node "$REPO_ROOT/scripts/review-event-quality.mjs" --out="$REPO_ROOT/docs/operations/2026-10-30-promotion-review/quality-final.json"; then
 scheduled_record_step event-quality ok 'all candidates/publications; duplicate, series, coordinate and pre-approval checks'
else
 scheduled_record_step event-quality failed 'inspect audit request'
fi
scheduled_emit_cursor_review
if scheduled_maintenance_had_failure; then exit 1; fi
echo 'Recovered maintenance complete; collection, details and AI were already completed.'
