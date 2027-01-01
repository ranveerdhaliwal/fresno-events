import { readPreviewWindow } from "./preview-window";
import { isPreview, publicApiUrl } from "@/lib/preview-api";
import {
  buildSection,
  resolvePacificDateWindow,
  pacificStartOfDay,
  pacificEndOfDay,
  type ApiResponse,
  type CalendarMonthResponse,
  type EventDetailResponse,
  type EventListItem,
  type EventListResponse,
  type EventSectionsResponse,
  type HomepageCurationResponse,
  type VenueDetailResponse
} from "@fresno-events/shared";

import { getMockEventBySlug, getMockEventList } from "@/services/events.mock";
import type { EventDetailResult, EventListResult, HomepageCurationResult } from "@/services/events.types";

// Validate each page before filtering, merging or publishing it to the query cache.
// An invalid preview timestamp must not silently disappear into an empty day.
function validScheduleRow(item: EventListItem): boolean {
  const event = item?.event;
  return typeof event?.id === "string" && event.id.length > 0 &&
    typeof event.startTs === "string" && Number.isFinite(Date.parse(event.startTs)) &&
    (event.endTs == null || (typeof event.endTs === "string" && Number.isFinite(Date.parse(event.endTs)))) &&
    typeof item.venue?.name === "string";
}

function checkedPage(data: EventListResponse): EventListResponse {
  if (!Array.isArray(data?.items) || !data.items.every(validScheduleRow)) {
    throw new Error("Invalid event list response");
  }
  return data;
}

export async function listDayEvents(isoDate: string, signal?: AbortSignal): Promise<EventListResult> {
  const from = pacificStartOfDay(isoDate);
  const until = new Date(pacificEndOfDay(isoDate).getTime() + 1);
  return listEvents({ from, until, limit: 100, ...(signal ? { signal } : {}) });
}

export const eventsService = {
  listWeekEvents,
  listWeekThroughSunday,
  listDayEvents,
  listSeriesEvents,
  getEventDetail,
  getHomepageCuration,
  getEventSections,
  getCalendarMonth,
  getVenueDetail
};

export async function listWeekEvents(options: {
  from: Date;
  until: Date;
  signal?: AbortSignal;
  guide?: "lights" | "free";
  limit?: number;
}): Promise<EventListResult> {
  return listEvents({
    from: options.from,
    until: options.until,
    ongoing: true,
    ...(options.guide ? { guide: options.guide } : {}),
    limit: options.limit ?? 50,
    ...(options.signal ? { signal: options.signal } : {})
  });
}

export async function listWeekThroughSunday(signal?: AbortSignal): Promise<EventListResult> {
  const window = resolvePacificDateWindow("thisWeek");
  return listEvents({
    from: window.from,
    until: window.until,
    limit: 100,
    ...(signal ? { signal } : {})
  });
}

export async function listSeriesEvents(seriesId: string, signal?: AbortSignal): Promise<EventListResult> {
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    return createMockResult({});
  }

  try {
    const url = publicApiUrl("/events", apiUrl);
    url.searchParams.set("series_id", seriesId);
    url.searchParams.set("limit", "50");
    const items: EventListItem[] = [];
    const seenCursors = new Set<string>();
    let generatedAt = "";
    while (true) {
      const response = await fetch(url, createRequestInit(signal));
      if (!response.ok) throw new Error(`Events API responded with ${response.status}`);
      const payload = (await response.json()) as ApiResponse<EventListResponse>;
      if (!payload.ok) throw new Error(payload.error.message);
      items.push(...payload.data.items);
      generatedAt = payload.data.generatedAt;
      const cursor = payload.data.nextCursor;
      if (!cursor) break;
      if (seenCursors.has(cursor)) throw new Error("Events API repeated a series cursor");
      seenCursors.add(cursor);
      url.searchParams.set("cursor", cursor);
    }
    return {
      items,
      nextCursor: null,
      source: "api",
      generatedAt
    };
  } catch (error) {
    if (isPreview()) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    return createMockResult({});
  }
}

export async function getEventSections(
  signal?: AbortSignal
): Promise<EventSectionsResponse & { source: "api" | "mock" }> {
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    return createMockSectionsResult(signal);
  }

  if (isPreview()) {
    const now = new Date();
    const week = resolvePacificDateWindow("thisWeek", now);
    const weekend = resolvePacificDateWindow("thisWeekend", now);
    const from = new Date(Math.min(+week.from, +weekend.from));
    const { items } = await listWeekEvents({ from, until: week.until, ...(signal ? { signal } : {}) });
    return {
      source: "api",
      generatedAt: now.toISOString(),
      today: buildSection(items, "today", now),
      week: buildSection(items, "thisWeek", now),
      weekend: buildSection(items, "thisWeekend", now)
    };
  }
  const response = await fetch(publicApiUrl("/events/sections", apiUrl), createRequestInit(signal));
  if (!response.ok) {
    throw new Error(`Sections API responded with ${response.status}`);
  }
  const payload = (await response.json()) as ApiResponse<EventSectionsResponse>;
  if (!payload.ok) {
    throw new Error(payload.error.message);
  }
  // Do not cache a malformed response as a successful (possibly empty) schedule.
  for (const bucket of [payload.data?.today, payload.data?.week, payload.data?.weekend]) {
    if (
      !Array.isArray(bucket?.preview) ||
      !Number.isInteger(bucket.total) ||
      !Number.isInteger(bucket.hidden) ||
      !Number.isFinite(Date.parse(bucket.fromIso)) ||
      !Number.isFinite(Date.parse(bucket.untilIso)) ||
      !bucket.preview.every(validScheduleRow)
    ) {
      throw new Error("Invalid event section response");
    }
  }
  return { ...payload.data, source: "api" };
}

export async function getCalendarMonth(
  year: number,
  month: number,
  signal?: AbortSignal
): Promise<CalendarMonthResponse & { source: "api" | "mock" }> {
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    throw new Error("The calendar API is not configured.");
  }

  const url = publicApiUrl("/events/calendar", apiUrl);
  url.searchParams.set("year", String(year));
  url.searchParams.set("month", String(month));
  const response = await fetch(url, createRequestInit(signal));
  if (!response.ok) {
    throw new Error(`Calendar API responded with ${response.status}`);
  }
  const payload = (await response.json()) as ApiResponse<CalendarMonthResponse>;
  if (!payload.ok) {
    throw new Error(payload.error.message);
  }
  return { ...payload.data, source: "api" };
}

export async function getVenueDetail(slug: string, signal?: AbortSignal) {
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    throw new Error("Venue detail requires API");
  }

  const response = await fetch(publicApiUrl(`/venues/${slug}`, apiUrl), createRequestInit(signal));
  if (!response.ok) {
    throw new Error(`Venue API responded with ${response.status}`);
  }
  const payload = (await response.json()) as ApiResponse<VenueDetailResponse>;
  if (!payload.ok) {
    throw new Error(payload.error.message);
  }
  return payload.data;
}

export async function getEventDetail(slug: string, signal?: AbortSignal): Promise<EventDetailResult> {
  const apiUrl = getApiUrl();

  if (!apiUrl) {
    return createMockDetailResult(slug);
  }

  try {
    const response = await fetch(publicApiUrl(`/events/${slug}`, apiUrl), createRequestInit(signal));

    if (!response.ok) {
      throw new Error(`Event API responded with ${response.status}`);
    }

    const payload = (await response.json()) as ApiResponse<EventDetailResponse>;

    if (!payload.ok) {
      throw new Error(payload.error.message);
    }

    const item: EventListItem = {
      event: payload.data.event,
      venue: payload.data.venue,
      ...(payload.data.heroImage ? { heroImage: payload.data.heroImage } : {})
    };

    return {
      detail: payload.data,
      item,
      source: "api",
      generatedAt: new Date().toISOString()
    };
  } catch (error) {
    if (isPreview()) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }

    const mock = getMockEventBySlug(slug);

    if (!mock) {
      throw error;
    }

    console.warn("Falling back to mock event detail because the Events API is unavailable.", error);
    return createMockDetailResult(slug);
  }
}

export async function getHomepageCuration(signal?: AbortSignal): Promise<HomepageCurationResult> {
  const apiUrl = getApiUrl();

  if (!apiUrl) {
    return createMockHomepageResult(signal);
  }

  const response = await fetch(publicApiUrl("/events/homepage", apiUrl), createRequestInit(signal));

  if (!response.ok) {
    throw new Error(`Homepage API responded with ${response.status}`);
  }

  const payload = (await response.json()) as ApiResponse<HomepageCurationResponse>;

  if (!payload.ok) {
    throw new Error(payload.error.message);
  }

  return {
    ...payload.data,
    source: "api"
  };
}

async function listEvents(options: {
  guide?: "lights" | "free";
  ongoing?: boolean;
  from?: Date;
  until?: Date;
  limit: number;
  signal?: AbortSignal;
}): Promise<EventListResult> {
  const apiUrl = getApiUrl();

  if (!apiUrl) {
    return createMockResult(options);
  }

  const url = publicApiUrl("/events", apiUrl);
  url.searchParams.set("limit", String(Math.min(50, options.limit)));

  if (options.guide) url.searchParams.set("guide", options.guide);
  if (options.ongoing) url.searchParams.set("ongoing", "true");
  if (options.from) {
    url.searchParams.set("from", options.from.toISOString());
  }

  if (options.until) {
    url.searchParams.set("until", options.until.toISOString());
  }

  // The current public API predates general cursors. Preview dates can be
  // split into smaller half-open windows until the upgraded Worker ships.
  if (isPreview() && options.from && options.until) {
    const from = options.from;
    const since = options.ongoing ? new Date(+from - 86400000) : from;
    const result = await readPreviewWindow(since, options.until, async (start, end) => {
      const part = new URL(url);
      part.searchParams.set("from", start.toISOString());
      part.searchParams.set("until", end.toISOString());
      part.searchParams.set("limit", "50");
      const response = await fetch(part, createRequestInit(options.signal));
      if (!response.ok) throw new Error("Preview API responded with " + response.status);
      const payload = (await response.json()) as ApiResponse<EventListResponse>;
      if (!payload.ok) throw new Error(payload.error.message);
      return checkedPage(payload.data);
    });
    return {
      ...result,
      source: "api",
      items: result.items.filter(
        ({ event }) =>
          Date.parse(event.startTs) >= +from || (options.ongoing && Date.parse(event.endTs ?? "") > +from)
      )
    };
  }
  const items = new Map<string, EventListItem>();
  let previous = 0;
  for (;;) {
    const response = await fetch(new URL(url), createRequestInit(options.signal));
    if (!response.ok) throw new Error("Events API responded with " + response.status);
    const payload = (await response.json()) as ApiResponse<EventListResponse>;
    if (!payload.ok) throw new Error(payload.error.message);
    const { items: rows, nextCursor, generatedAt } = checkedPage(payload.data);
    for (const item of rows) items.set(item.event.id, item);
    if (!nextCursor) return { items: [...items.values()], nextCursor: null, source: "api", generatedAt };
    const offset = Number(nextCursor);
    if (!Number.isSafeInteger(offset) || offset <= previous) throw new Error("Invalid event page cursor");
    previous = offset;
    url.searchParams.set("cursor", nextCursor);
  }
}

function createRequestInit(signal?: AbortSignal): RequestInit {
  return {
    headers: { Accept: "application/json" },
    ...(signal ? { signal } : {})
  };
}

function createMockResult(options: { from?: Date; until?: Date } = {}): EventListResult {
  const items = getMockEventList().filter((item) =>
    isWithinWindow(item.event.startTs, options.from, options.until)
  );

  return {
    items,
    nextCursor: null,
    source: "mock",
    generatedAt: new Date().toISOString()
  };
}

async function createMockHomepageResult(signal?: AbortSignal): Promise<HomepageCurationResult> {
  const list = await listWeekThroughSunday(signal);
  const featured = list.items.slice(0, 7).map((item, index) => ({
    position: index + 1,
    source: "auto" as const,
    item
  }));

  return {
    featured,
    biggestMonth: list.items.slice(0, 10),
    generatedAt: list.generatedAt,
    source: "mock"
  };
}

async function createMockSectionsResult(signal?: AbortSignal) {
  signal?.throwIfAborted();
  const now = new Date();
  const items = getMockEventList();
  return {
    today: buildSection(items, "today", now),
    week: buildSection(items, "thisWeek", now),
    weekend: buildSection(items, "thisWeekend", now),
    generatedAt: now.toISOString(),
    source: "mock" as const
  };
}

function createMockDetailResult(slug: string): EventDetailResult {
  const item = getMockEventBySlug(slug);

  if (!item) {
    throw new Error(`Mock event ${slug} could not be found.`);
  }

  return {
    detail: {
      event: item.event,
      venue: item.venue,
      ...(item.heroImage
        ? { heroImage: item.heroImage, galleryImages: [item.heroImage] }
        : { galleryImages: [] }),
      relatedEvents: getMockEventList()
        .filter((related) => related.event.id !== item.event.id)
        .slice(0, 3)
        .map(({ event, venue, heroImage }) => (heroImage ? { event, venue, heroImage } : { event, venue }))
    },
    item,
    source: "mock",
    generatedAt: new Date().toISOString()
  };
}

function getApiUrl() {
  const value = import.meta.env.VITE_API_URL?.trim();
  return value ? value : null;
}

function isWithinWindow(value: string, from?: Date, until?: Date) {
  const date = new Date(value);

  if (from && date < from) {
    return false;
  }

  if (until && date >= until) {
    return false;
  }

  return true;
}
