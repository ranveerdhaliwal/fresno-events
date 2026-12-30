#!/usr/bin/env node
/**
 * Print ingest health + persist summary from a /trigger JSON response (preflight or promote).
 * Usage: curl ... | node scripts/ingest-print-preflight-summary.mjs
 * Exits 1 when any source health is FAIL or promote did not persist.
 */

import { readFileSync } from "node:fs";
import { isExpectedSeasonalEmpty } from "./ingest-source-health.utils.mjs";

const PST = "America/Los_Angeles";
const TITLE_MAX = 34;
const URL_LABEL_MAX = 30;

/** @param {string} text @param {number} max */
function truncateEnd(text, max) {
  if (text.length <= max) {
    return text;
  }
  return `${text.slice(0, max - 1)}…`;
}

/** Path only (no domain) for compact terminal display; full URL stays in OSC 8 target. */
/** @param {string} url @param {number} [maxLen] */
function shortUrlPath(url, maxLen = URL_LABEL_MAX) {
  try {
    const u = new URL(url);
    let path = u.pathname || "/";
    if (u.search) {
      path += u.search;
    }
    try {
      path = decodeURI(path);
    } catch {
      /* keep encoded */
    }
    return truncateEnd(path, maxLen);
  } catch {
    return truncateEnd(url, maxLen);
  }
}

/** Full URL in OSC 8 target; visible text can be shorter. */
/** @param {string} url @param {string} label */
function terminalLink(url, label) {
  const safe = url.trim();
  if (!safe.startsWith("http")) {
    return label;
  }
  if (process.env.NO_HYPERLINK === "1" || !process.stdout.isTTY) {
    return label;
  }
  return `\u001b]8;;${safe}\u0007${label}\u001b]8;;\u0007`;
}

/** @param {string | undefined} iso */
function isDateOnlyStart(iso) {
  if (!iso) {
    return false;
  }
  const d = new Date(iso);
  return !Number.isNaN(d.getTime()) && d.getUTCHours() === 12 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0;
}

/** @param {string | undefined} iso */
function formatPstShort(iso) {
  if (!iso) {
    return "";
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: PST,
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  }).formatToParts(d);
  const get = (type) => parts.find((p) => p.type === type)?.value ?? "";
  const dateLabel = `${get("month")}/${get("day")}`;
  if (isDateOnlyStart(iso)) {
    return dateLabel;
  }
  const meridiem = get("dayPeriod").toLowerCase().startsWith("p") ? "p" : "a";
  return `${dateLabel} ${get("hour")}:${get("minute")}${meridiem}`;
}

const input = readFileSync(0, "utf8").trim();
if (!input) {
  process.exit(0);
}

/** @type {unknown} */
let body;
try {
  body = JSON.parse(input);
} catch {
  console.error("Preflight: invalid JSON response from ingest worker.");
  process.exit(1);
}

if (
  typeof body !== "object" ||
  body === null ||
  !("data" in body) ||
  typeof body.data !== "object" ||
  body.data === null ||
  !("summaries" in body.data) ||
  !Array.isArray(body.data.summaries)
) {
  console.error("Preflight: unexpected response shape.");
  process.exit(1);
}

/** @typedef {{ title?: string, url?: string, start_ts?: string }} EventLink */
/** @typedef {{ processed?: number, updated?: number, skipped_sufficient_data?: number, skipped_pending_detail?: number, errors?: number, auto_rejected?: number }} EnrichmentMetric */
/** @typedef {{ url?: string, label?: string, events_found?: number, venue_key?: string, event_source?: string, detail_urls_planned?: number, detail_urls_visited?: number, dry_run_plan?: boolean, listing_urls?: string[], detail_urls?: string[], event_links?: EventLink[], strategy?: string, ingest_lane?: string, detail_mode?: string, enrichment?: EnrichmentMetric, fetch_urls?: string[] }} SeedMetric */
/** @typedef {{ url?: string, message?: string }} ScrapeError */
/** @typedef {{ code?: string, message?: string }} ValidationIssue */
/** @typedef {{ title?: string, start_ts?: string, venue_name?: string, source?: string, source_event_id?: string, kept_source_event_id?: string, kept_title?: string, match?: string, external_url?: string, kept_external_url?: string }} BatchDuplicateItem */

/** @typedef {{ source?: string, title?: string, start_ts?: string, external_url?: string, source_event_id?: string, changed_fields?: string[] }} AuditItem */
/** @typedef {{ key: string, label: string, url: string, eventSource: string | null, eventsFound: number, errors: ScrapeError[], soft: ValidationIssue[], status: "OK" | "WARN" | "FAIL", detail: string | null, metric?: SeedMetric }} SourceHealth */

/** @param {SeedMetric | undefined} metric */
function formatVenueMethod(metric) {
  if (!metric) {
    return null;
  }
  const parts = [];
  if (metric.strategy) {
    parts.push(`strategy=${metric.strategy}`);
  }
  if (metric.ingest_lane) {
    parts.push(`${metric.ingest_lane} lane`);
  }
  if (metric.detail_mode) {
    parts.push(`detail=${metric.detail_mode}`);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** @param {string} indent @param {string} label @param {string} url */
function printUrlLine(indent, label, url) {
  const safe = url?.trim();
  if (!safe?.startsWith("http")) {
    return;
  }
  const linked =
    process.env.NO_HYPERLINK === "1" || !process.stdout.isTTY
      ? safe
      : terminalLink(safe, safe);
  console.log(`${indent}${label.padEnd(5)} ${linked}`);
}

/** @param {SeedMetric | undefined} metric @param {string} [indent] */
function printVenueSourceLines(metric, indent = "  ") {
  if (!metric) {
    return;
  }
  const method = formatVenueMethod(metric);
  if (method) {
    console.log(`${indent}method: ${method}`);
  }

  const site = (metric.listing_urls?.[0] ?? metric.url ?? "").trim();
  if (site.startsWith("http")) {
    printUrlLine(indent, "site", site);
  }

  const fetchUrls = [...new Set(metric.fetch_urls ?? [])].filter((u) => u.startsWith("http"));
  for (const fetchUrl of fetchUrls) {
    if (fetchUrl === site) {
      continue;
    }
    printUrlLine(indent, "fetch", fetchUrl);
  }
}

const STALE_VALIDATION_PATTERN = /errors=\d+ exceeds maxErrors=/;

/** @param {unknown} summary */
function isStaleValidationSummary(summary) {
  if (!isRecord(summary) || !isRecord(summary.validation) || !Array.isArray(summary.validation.hard)) {
    return false;
  }
  return summary.validation.hard.some(
    (issue) => isRecord(issue) && typeof issue.message === "string" && STALE_VALIDATION_PATTERN.test(issue.message)
  );
}

/** @param {unknown} value @returns {value is Record<string, unknown>} */
function isRecord(value) {
  return typeof value === "object" && value !== null;
}

/** @param {string} url */
/** Drop feed/query variants so preflight rows match one show per URL. */
function normalizePreflightDetailUrl(url) {
  try {
    const u = new URL(url);
    if (u.searchParams.get("format") === "ical") {
      u.search = "";
    }
    return u.href.replace(/\/+$/, "");
  } catch {
    return url;
  }
}

function titleFromUrl(url) {
  try {
    const slug = new URL(url).pathname.split("/").filter(Boolean).pop() ?? "event";
    return slug.replace(/-/g, " ");
  } catch {
    return url;
  }
}

/** @param {AuditItem | EventLink} item */
function resolveEventUrl(item) {
  if ("url" in item && typeof item.url === "string" && item.url.startsWith("http")) {
    return item.url;
  }
  if ("external_url" in item && typeof item.external_url === "string" && item.external_url.startsWith("http")) {
    return item.external_url;
  }
  if (
    "source_event_id" in item &&
    typeof item.source_event_id === "string" &&
    item.source_event_id.startsWith("http")
  ) {
    return item.source_event_id;
  }
  return "";
}

/** @param {BatchDuplicateItem} item */
function printBatchDuplicateLine(item) {
  const dropped = truncateEnd(item.title?.trim() || "(untitled)", TITLE_MAX);
  const kept = truncateEnd(item.kept_title?.trim() || "(untitled)", TITLE_MAX);
  const when = formatPstShort(item.start_ts);
  const droppedUrl = resolveEventUrl(item);
  const keptUrl =
    typeof item.kept_external_url === "string" && item.kept_external_url.startsWith("http")
      ? item.kept_external_url
      : "";
  const match = item.match ? ` [${item.match}]` : "";

  const droppedLabel = droppedUrl
    ? `${dropped} - ${terminalLink(droppedUrl, shortUrlPath(droppedUrl))}`
    : dropped;
  console.log(`  − ${droppedLabel}${when ? ` - ${when}` : ""}${match}`);

  const keptLabel = keptUrl
    ? `${kept} - ${terminalLink(keptUrl, shortUrlPath(keptUrl))}`
    : kept;
  console.log(`    kept: ${keptLabel} (${item.kept_source_event_id ?? "?"})`);
}

/** @param {BatchDuplicateItem[]} items */
function printBatchDuplicatesSection(items) {
  if (items.length === 0) {
    return;
  }
  console.log(`−${items.length} within-batch duplicate(s) removed before validation:`);
  for (const item of items) {
    printBatchDuplicateLine(item);
  }
  console.log("");
}

/** @param {{ title?: string, url?: string, start_ts?: string }} row */
function printEventLine(row) {
  const title = truncateEnd(row.title?.trim() || "(untitled)", TITLE_MAX);
  const url = resolveEventUrl(row);
  const when = formatPstShort(row.start_ts);
  if (url) {
    const link = terminalLink(url, shortUrlPath(url));
    console.log(`  ${title} - ${link}${when ? ` - ${when}` : ""}`);
  } else {
    console.log(`  ${title}${when ? ` - ${when}` : ""}`);
  }
}

/** @param {SeedMetric} metric @param {AuditItem[]} newItems */
function collectVenueEvents(metric, newItems) {
  /** @type {{ title: string, url: string, start_ts?: string }[]} */
  const rows = [];
  const source = metric.event_source ?? null;
  const filteredNewItems = newItems.filter((item) => !source || item.source === source);

  if (filteredNewItems.length > 0) {
    for (const item of filteredNewItems) {
      rows.push({
        title: item.title?.trim() || "(untitled)",
        url: resolveEventUrl(item),
        ...(item.start_ts ? { start_ts: item.start_ts } : {})
      });
    }
  } else {
    for (const link of metric.event_links ?? []) {
      rows.push({
        title: link.title?.trim() || titleFromUrl(link.url ?? ""),
        url: link.url?.trim() ?? "",
        ...(link.start_ts ? { start_ts: link.start_ts } : {})
      });
    }

    if (rows.length === 0) {
      const seen = new Set();
      for (const url of metric.detail_urls ?? []) {
        if (!url.startsWith("http")) {
          continue;
        }
        const key = normalizePreflightDetailUrl(url);
        if (seen.has(key)) {
          continue;
        }
        seen.add(key);
        rows.push({ title: titleFromUrl(key), url: key });
      }
    }
  }

  const allHaveStart = rows.length > 0 && rows.every((row) => row.start_ts);
  if (allHaveStart) {
    rows.sort((a, b) => new Date(a.start_ts).getTime() - new Date(b.start_ts).getTime());
  } else if (rows.some((row) => row.start_ts)) {
    rows.sort((a, b) => {
      if (!a.start_ts && !b.start_ts) {
        return 0;
      }
      if (!a.start_ts) {
        return 1;
      }
      if (!b.start_ts) {
        return -1;
      }
      return new Date(a.start_ts).getTime() - new Date(b.start_ts).getTime();
    });
  }

  return { rows };
}

/** @param {AuditItem[]} items @param {"new" | "changed"} kind */
function printPersistItemList(items, kind) {
  const prefix = kind === "new" ? "+" : "~";
  for (const item of items) {
    printEventLine({
      title: item.title,
      url: resolveEventUrl(item),
      start_ts: item.start_ts
    });
    if (kind === "changed") {
      const fields = Array.isArray(item.changed_fields) ? item.changed_fields.join(", ") : "?";
      console.log(`    ${prefix} ${fields}`);
    }
  }
}

/** @param {{ new: number, changed: number, unchanged: number, new_items: AuditItem[], changed_items: AuditItem[] }} merged */
function printPromotePersistSection(merged) {
  const hasCounts = merged.new > 0 || merged.changed > 0 || merged.unchanged > 0;

  console.log("");
  console.log("=== Promote persist ===");

  if (!hasCounts) {
    console.log("Persist summary unavailable (venue-ingest may not have returned audit).");
    return;
  }

  console.log(`+${merged.new} new  ~${merged.changed} changed  =${merged.unchanged} unchanged`);

  if (merged.new === 0 && merged.changed === 0 && merged.unchanged > 0) {
    console.log(`All ${merged.unchanged} events unchanged — nothing new to review from this run.`);
    return;
  }

  if (merged.new_items.length > 0) {
    console.log("");
    console.log("New:");
    printPersistItemList(merged.new_items, "new");
  }

  if (merged.changed_items.length > 0) {
    console.log("");
    console.log("Changed:");
    printPersistItemList(merged.changed_items, "changed");
  }
}

/** @param {SeedMetric[]} metrics @param {{ new: number, changed: number, unchanged: number, new_items: AuditItem[], changed_items: AuditItem[], batch_duplicate_items?: BatchDuplicateItem[] }} merged @param {Map<string, number>} [postDedupeCounts] */
function printPreflightEventSummary(metrics, merged, postDedupeCounts) {
  const browserDryRunOnly =
    metrics.length > 0 &&
    metrics.every((m) => m.dry_run_plan === true && (m.event_links?.length ?? 0) === 0);

  if (merged.new === 0 && merged.changed === 0 && merged.unchanged === 0 && metrics.length === 0) {
    console.log("=== Preflight persist preview ===");
    console.log("Unavailable (no Supabase config or zero scraped events).");
    return;
  }

  console.log("=== Preflight summary (no DB writes) ===");
  if (merged.new > 0 || merged.changed > 0 || merged.unchanged > 0) {
    console.log(`+${merged.new} new  ~${merged.changed} changed  =${merged.unchanged} unchanged`);
  }
  if ((merged.batch_duplicate_items?.length ?? 0) > 0) {
    const removed = merged.batch_duplicate_items.length;
    const raw = merged.raw_events_found;
    const kept = merged.new > 0 ? merged.new : null;
    if (typeof raw === "number" && typeof kept === "number") {
      console.log(`−${removed} batch duplicate(s) removed (${raw} raw → ${kept} kept)`);
    } else {
      console.log(`−${removed} batch duplicate(s) removed`);
    }
  }
  if (browserDryRunOnly && merged.new === 0) {
    console.log("(Browser venues: listing + detail URLs below; full parse on promote.)");
  }
  console.log("");

  if (merged.batch_duplicate_items?.length) {
    printBatchDuplicatesSection(merged.batch_duplicate_items);
  }

  for (const metric of metrics) {
    const key = metric.venue_key ?? metric.label ?? "venue";
    const planned =
      metric.dry_run_plan === true && typeof metric.detail_urls_planned === "number"
        ? metric.detail_urls_planned
        : null;
    const count = postDedupeCounts?.get(key) ?? planned ?? metric.events_found ?? 0;
    const countLabel = planned !== null ? "shows planned" : "events";
    const source = metric.event_source ? ` · ${metric.event_source}` : "";

    console.log(`${key} (${count} ${countLabel})${source}`);
    printVenueSourceLines(metric);

    const { rows } = collectVenueEvents(metric, merged.new_items);
    for (const row of rows) {
      printEventLine(row);
    }

    console.log("");
  }

  if (merged.changed_items.length > 0) {
    console.log("Changed:");
    for (const item of merged.changed_items) {
      const fields = Array.isArray(item.changed_fields) ? item.changed_fields.join(", ") : "?";
      printEventLine({
        title: item.title,
        url: resolveEventUrl(item),
        start_ts: item.start_ts
      });
      console.log(`  (${fields})`);
    }
    console.log("");
  }
}

/** @param {SeedMetric} metric @param {ScrapeError[]} errors @param {ValidationIssue[]} softIssues @returns {SourceHealth} */
function healthFromSeedMetric(metric, errors, softIssues) {
  const key = metric.venue_key ?? metric.label ?? metric.url ?? "unknown";
  const label = metric.label ?? key;
  const url = metric.url ?? "";
  const eventSource = metric.event_source ?? null;
  const eventsFound = typeof metric.events_found === "number" ? metric.events_found : 0;
  const detailUrlsPlanned =
    typeof metric.detail_urls_planned === "number" ? metric.detail_urls_planned : eventsFound;
  const dryRunPlan = metric.dry_run_plan === true;
  const matchedErrors = errorsForUrl(errors, url);

  const soft = softIssues.filter((issue) => {
    const message = issue.message ?? "";
    if (eventSource && message.includes(eventSource)) {
      return true;
    }
    return url && message.toLowerCase().includes(hostname(url));
  });

  let status = /** @type {"OK" | "WARN" | "FAIL"} */ ("OK");
  let detail = null;

  if (eventsFound === 0 && matchedErrors.length > 0) {
    status = "FAIL";
    detail = formatErrors(matchedErrors);
  } else if (eventsFound === 0 && detailUrlsPlanned > 0 && dryRunPlan) {
    status = "OK";
    detail = `${detailUrlsPlanned} detail URL(s) on promote`;
  } else if (eventsFound === 0 && key === "ccparent-snow-day" && soft.length === 0) {
    // This adapter searches for one named program in a rolling 90-day window.
    status = "WARN";
    detail = "No upcoming Clovis Community Snow Day in the source calendar";
  } else if (eventsFound === 0 && isExpectedSeasonalEmpty(key)) {
    status = "WARN";
    detail = "No upcoming Fair/Fairgrounds listings; outside annual Fair season";
  } else if (eventsFound === 0) {
    status = "FAIL";
    detail =
      soft.length > 0
        ? soft.map((issue) => issue.message).filter(Boolean).join("; ")
        : dryRunPlan || eventSource
          ? "No events returned"
          : "No events — check BR/LLM in .dev.vars";
  } else if (soft.length > 0) {
    status = "WARN";
    detail = soft.map((issue) => issue.message).filter(Boolean).join("; ");
  }

  return { key, label, url, eventSource, eventsFound, errors: matchedErrors, soft, status, detail, metric };
}

/** @param {unknown} summary @returns {SourceHealth[]} */
function collectSourceHealth(summary) {
  if (!isRecord(summary)) {
    return [];
  }

  const errors = Array.isArray(summary.scrape_errors) ? summary.scrape_errors : [];
  const soft = isRecord(summary.validation) && Array.isArray(summary.validation.soft) ? summary.validation.soft : [];
  const seedMetrics = Array.isArray(summary.seed_metrics) ? summary.seed_metrics : [];

  if (seedMetrics.length > 0) {
    const postDedupe =
      seedMetrics.length === 1 && typeof summary.events_found === "number"
        ? summary.events_found
        : null;
    return seedMetrics.map((metric) => {
      const row = healthFromSeedMetric(/** @type {SeedMetric} */ (metric), errors, soft);
      // Browser dry-run: summary.events_found is 0; seed metric carries planned detail URL count.
      if (postDedupe !== null && metric.dry_run_plan !== true) {
        return { ...row, eventsFound: postDedupe };
      }
      return row;
    });
  }

  const source = typeof summary.source === "string" ? summary.source : "unknown";
  const eventsFound = typeof summary.events_found === "number" ? summary.events_found : 0;
  const ok = summary.ok === true;
  const validationOk = isRecord(summary.validation) ? summary.validation.ok === true : true;
  const hard = isRecord(summary.validation) && Array.isArray(summary.validation.hard) ? summary.validation.hard : [];

  let status = /** @type {"OK" | "WARN" | "FAIL"} */ ("OK");
  let detail = null;

  if (!ok || !validationOk || hard.length > 0) {
    status = "FAIL";
    detail = hard.map((issue) => issue.message).filter(Boolean).join("; ") || "Validation failed";
  } else if (eventsFound === 0 && errors.length > 0) {
    status = "FAIL";
    detail = formatErrors(errors);
  } else if (eventsFound === 0) {
    status = "FAIL";
    detail = "No events returned";
  } else if (soft.length > 0) {
    status = "WARN";
    detail = soft.map((issue) => issue.message).filter(Boolean).join("; ");
  }

  return [
    {
      key: source,
      label: source,
      url: "",
      eventSource: null,
      eventsFound,
      errors,
      soft,
      status,
      detail
    }
  ];
}

/** @param {string} url */
function hostname(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url.replace(/^www\./, "");
  }
}

/** @param {string} url */
function domainStem(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "").split(".")[0] ?? "";
  } catch {
    return url.replace(/^www\./, "").split(".")[0] ?? "";
  }
}

/** @param {ScrapeError[]} errors @param {string} url */
function errorsForUrl(errors, url) {
  if (!url) {
    return errors;
  }
  const stem = domainStem(url);
  return errors.filter((error) => error.url && domainStem(error.url) === stem);
}

/** @param {EnrichmentMetric | undefined} enrichment */
function formatEnrichedCount(enrichment) {
  if (!enrichment) {
    return "  —";
  }
  const llm = typeof enrichment.updated === "number" ? enrichment.updated : 0;
  const skipped =
    (enrichment.skipped_sufficient_data ?? 0) + (enrichment.skipped_pending_detail ?? 0);
  if (skipped > 0 && llm === 0) {
    return String(skipped);
  }
  if (skipped > 0) {
    return `${llm}+${skipped}skip`;
  }
  return String(llm);
}

/** @param {SeedMetric | undefined} metric */
function formatDetailPages(metric) {
  if (!metric) {
    return "  —";
  }
  if (metric.detail_mode === "none") {
    return "none";
  }
  const visited = typeof metric.detail_urls_visited === "number" ? metric.detail_urls_visited : 0;
  const planned = typeof metric.detail_urls_planned === "number" ? metric.detail_urls_planned : null;
  if (planned !== null && visited === 0) {
    return `0/${planned}`;
  }
  return String(visited);
}

/** @param {Record<string, unknown>} summary @param {SeedMetric | undefined} metric */
function printPromoteResultLine(summary, metric) {
  const source =
    typeof metric?.venue_key === "string"
      ? metric.venue_key
      : typeof summary.source === "string"
        ? summary.source
        : "unknown";
  const eventsFound =
    typeof metric?.events_found === "number"
      ? metric.events_found
      : typeof summary.events_found === "number"
        ? summary.events_found
        : 0;
  const errorCount = typeof summary.errors === "number" ? summary.errors : 0;
  const ok = summary.ok === true;
  const persisted =
    isRecord(summary.persistence) && summary.persistence.persisted === true;
  const candidates =
    isRecord(summary.persistence) && typeof summary.persistence.candidates === "number"
      ? summary.persistence.candidates
      : eventsFound;
  const enrichment = metric?.enrichment ?? (isRecord(summary.enrichment) ? summary.enrichment : undefined);
  const status = ok && persisted ? "OK  " : "FAIL";

  console.log(
    `${status} ${source.padEnd(22)} scraped ${String(eventsFound).padStart(3)}  persisted ${persisted ? String(candidates).padStart(3) : " no "}  enriched ${formatEnrichedCount(enrichment).padStart(6)}  detail ${formatDetailPages(metric).padStart(5)}  errors ${errorCount}`
  );

  if (!ok && typeof summary.message === "string" && summary.message) {
    console.log(`     ${summary.message}`);
  } else if (!persisted && isRecord(summary.persistence) && typeof summary.persistence.reason === "string") {
    console.log(`     ${summary.persistence.reason}`);
  }
}

/** @param {ScrapeError[]} errors */
function formatErrors(errors) {
  const first = errors[0];
  if (!first) {
    return "Request errors";
  }
  const count = errors.length;
  const message = first.message ?? "error";
  const url = first.url ? ` — ${first.url}` : "";
  return count > 1 ? `${message} (${count} errors)${url}` : `${message}${url}`;
}

/** @type {SourceHealth[]} */
const healthRows = [];
for (const summary of body.data.summaries) {
  healthRows.push(...collectSourceHealth(summary));
}

const isPromote = body.data.summaries.some(
  (summary) => isRecord(summary) && summary.dry_run !== true && "persistence" in summary
);

const staleWorker = body.data.summaries.some((summary) => isStaleValidationSummary(summary));
if (staleWorker) {
  console.error("");
  console.error("Stale ingest worker — validation fix not loaded.");
  console.error("Stop and restart: pnpm ingest:dev");
  console.error("(Expected validation_policy: recoverable_errors_soft_v2 on GET /health)");
  console.error("");
}

console.log("");
console.log(isPromote ? "=== Promote source health ===" : "=== Preflight source health ===");
for (const row of healthRows) {
  const pad = row.status.padEnd(4);
  const name = row.key.padEnd(22);
  const count = String(row.eventsFound).padStart(3);
  const source = row.eventSource ? ` ${row.eventSource}` : "";
  console.log(`${pad} ${name} ${count} events${source}`);
  if (row.metric) {
    printVenueSourceLines(row.metric, "     ");
  }
  if (row.detail) {
    console.log(`     ${row.detail}`);
  }
}

/** @type {{ new: number, changed: number, unchanged: number, new_items: AuditItem[], changed_items: AuditItem[], batch_duplicate_items: BatchDuplicateItem[], raw_events_found?: number }} */
const merged = {
  new: 0,
  changed: 0,
  unchanged: 0,
  new_items: [],
  changed_items: [],
  batch_duplicate_items: []
};

for (const summary of body.data.summaries) {
  if (!isRecord(summary) || !isRecord(summary.persist_preview)) {
    if (isRecord(summary) && Array.isArray(summary.batch_duplicate_items)) {
      merged.batch_duplicate_items.push(.../** @type {BatchDuplicateItem[]} */ (summary.batch_duplicate_items));
    }
    if (isRecord(summary) && typeof summary.raw_events_found === "number") {
      merged.raw_events_found = (merged.raw_events_found ?? 0) + summary.raw_events_found;
    }
    continue;
  }
  const preview = summary.persist_preview;
  merged.new += typeof preview.new === "number" ? preview.new : 0;
  merged.changed += typeof preview.changed === "number" ? preview.changed : 0;
  merged.unchanged += typeof preview.unchanged === "number" ? preview.unchanged : 0;
  if (Array.isArray(preview.new_items)) {
    merged.new_items.push(...preview.new_items);
  }
  if (Array.isArray(preview.changed_items)) {
    merged.changed_items.push(...preview.changed_items);
  }
  if (Array.isArray(preview.batch_duplicate_items)) {
    merged.batch_duplicate_items.push(...preview.batch_duplicate_items);
  } else if (Array.isArray(summary.batch_duplicate_items)) {
    merged.batch_duplicate_items.push(.../** @type {BatchDuplicateItem[]} */ (summary.batch_duplicate_items));
  }
  if (typeof summary.raw_events_found === "number") {
    merged.raw_events_found = (merged.raw_events_found ?? 0) + summary.raw_events_found;
  }
}

if (!isPromote) {
  /** @type {SeedMetric[]} */
  const allSeedMetrics = [];
  /** @type {Map<string, number>} */
  const postDedupeCounts = new Map();
  for (const summary of body.data.summaries) {
    if (!isRecord(summary)) {
      continue;
    }
    if (Array.isArray(summary.seed_metrics)) {
      allSeedMetrics.push(.../** @type {SeedMetric[]} */ (summary.seed_metrics));
    }
    if (
      typeof summary.events_found === "number" &&
      Array.isArray(summary.seed_metrics) &&
      summary.seed_metrics.length === 1
    ) {
      const metric = summary.seed_metrics[0];
      if (isRecord(metric)) {
        const key =
          typeof metric.venue_key === "string"
            ? metric.venue_key
            : typeof metric.label === "string"
              ? metric.label
              : null;
        if (key) {
          postDedupeCounts.set(key, summary.events_found);
        }
      }
    }
  }
  printPreflightEventSummary(allSeedMetrics, merged, postDedupeCounts);
}

if (isPromote) {
  console.log("");
  console.log("=== Promote result ===");
  for (const summary of body.data.summaries) {
    if (!isRecord(summary) || summary.dry_run === true) {
      continue;
    }
    const seedMetrics = Array.isArray(summary.seed_metrics) ? summary.seed_metrics : [];
    if (seedMetrics.length > 0) {
      for (const metric of seedMetrics) {
        printPromoteResultLine(summary, /** @type {SeedMetric} */ (metric));
      }
    } else {
      printPromoteResultLine(summary, undefined);
    }
    if (isRecord(summary.validation) && Array.isArray(summary.validation.soft) && summary.validation.soft.length > 0) {
      for (const issue of summary.validation.soft) {
        if (issue.message) {
          console.log(`     warn: ${issue.message}`);
        }
      }
    }
  }

  printPromotePersistSection(merged);
}

console.log("");

const promoteFailed = isPromote &&
  body.data.summaries.some(
    (summary) =>
      isRecord(summary) &&
      summary.dry_run !== true &&
      (summary.ok !== true ||
        !isRecord(summary.persistence) ||
        summary.persistence.persisted !== true)
  );

const anyFail = healthRows.some((row) => row.status === "FAIL") || promoteFailed || staleWorker;
process.exit(anyFail ? 1 : 0);
