import {
  resolvePacificDateWindow,
  selectEventPreview,
  type EventListItem,
  type EventSectionBucket,
  type EventSectionsResponse
} from "@fresno-events/shared";

import type { Env } from "@/env";
import { listEventsFromSupabase } from "@/lib/supabase-events";

async function loadSection(
  env: Env,
  preset: "today" | "thisWeek" | "thisWeekend",
  now: Date
): Promise<EventSectionBucket> {
  const window = resolvePacificDateWindow(preset, now);
  const items: EventListItem[] = [];
  let offset = 0;
  for (;;) {
    const page = await listEventsFromSupabase(env, {
      from: window.from,
      until: window.until,
      includeOngoing: true,
      limit: 200,
      offset
    });
    items.push(...page.items);
    if (!page.nextCursor) break;
    offset = Number(page.nextCursor);
  }
  // Today: show the full day (past, live, and later). Other presets keep preview caps.
  const { preview, total, hidden } =
    preset === "today" ? { preview: items, total: items.length, hidden: 0 } : selectEventPreview(items.filter(({event}) => {
          const end = event.endTs ? Date.parse(event.endTs) : Date.parse(event.startTs) + 7200000;
          return end > now.getTime() && event.status === "scheduled";
        }));
  return {
    preview,
    total,
    hidden,
    fromIso: window.fromIso,
    untilIso: window.untilIso
  };
}

export async function resolveEventSections(env: Env, now = new Date()): Promise<EventSectionsResponse> {
  const [today, week, weekend] = await Promise.all([
    loadSection(env, "today", now),
    loadSection(env, "thisWeek", now),
    loadSection(env, "thisWeekend", now)
  ]);

  return {
    today,
    week,
    weekend,
    generatedAt: now.toISOString()
  };
}

export function groupEventsByIsoDate(items: EventListItem[]): Map<string, EventListItem[]> {
  const map = new Map<string, EventListItem[]>();
  for (const item of items) {
    const iso = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Los_Angeles",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(new Date(item.event.startTs));
    const bucket = map.get(iso) ?? [];
    bucket.push(item);
    map.set(iso, bucket);
  }
  return map;
}
