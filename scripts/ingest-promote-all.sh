#!/usr/bin/env bash
# Full collection, details, AI enrichment and review checks. Never bulk approves.
set -euo pipefail
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export INGEST_MANUAL_PROMOTE=1
case "${1:-}" in
  --chat-enrich|--worker-enrich)
    [[ $# == 1 ]] || { echo "$1 takes no additional arguments" >&2; exit 2; }
    if [[ "$1" == --chat-enrich ]]; then export INGEST_ENRICHMENT_MODE=chat; else export INGEST_ENRICHMENT_MODE=worker; fi
    exec bash "$REPO_ROOT/scripts/ingest-scheduled-local.sh" ;;
  --venues-only) shift; exec bash "$REPO_ROOT/scripts/ingest-promote-venues.sh" "$@" ;;
  # Retain the historical collection-only flag for existing callers.
  --no-enrich) exec bash "$REPO_ROOT/scripts/ingest-promote-venues.sh" "$@" ;;
  -h|--help)
    echo "Usage: pnpm ingest:promote-all [--chat-enrich | --worker-enrich | --venues-only <venue collection flags>]"
    echo "Manual runs default to chat enrichment. Use --worker-enrich for the configured model provider."
    echo "Default: Ticketmaster + VenuNite + venues, details, AI, address cleanup, duplicate/series/coordinate audit."
    echo "Full runs also scan local story sources for private review. Use pnpm stories:discover for news only."
    echo "Relinking and orphan deletion are previewed; approvals require a reviewed explicit batch."
    exit 0 ;;
  "") export INGEST_ENRICHMENT_MODE="${INGEST_ENRICHMENT_MODE:-chat}"; exec bash "$REPO_ROOT/scripts/ingest-scheduled-local.sh" ;;
  *) echo "Collection flags require --venues-only; use --help for the full workflow." >&2; exit 2 ;;
esac
