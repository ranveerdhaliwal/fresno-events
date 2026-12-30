import {
  EVENT_PRIORITY_DEFAULT,
  eventCategories,
  pacificEndOfDay,
  pacificStartOfDay,
  type Event,
  type EventCategory,
  type EventDetailResponse,
  type EventListItem,
  parseLineup,
  type EventListResponse,
  type EventStatus,
  type ImageAsset,
  type Venue,
  type VenueDetailResponse
} from "@fresno-events/shared";

import type { Env } from "@/env";
import { toEventSource } from "@/lib/event-source";
import type { SupabaseEventRow, SupabaseImageRow, SupabaseVenueRow } from "@/lib/supabase-events.types";

export type { SupabaseEventRow, SupabaseImageRow, SupabaseVenueRow } from "@/lib/supabase-events.types";

const scheduledStatuses = ["scheduled", "sold_out", "postponed"] as const;
const validStatuses: EventStatus[] = ["scheduled", "cancelled", "postponed", "sold_out", "inferred_cancelled"];

export class SupabaseEventsError extends Error {
  constructor(
    message: string,
    readonly status = 502
  ) {
    super(message);
    this.name = "SupabaseEventsError";
  }
}

export interface MapBounds {
  swLat: number;
  swLng: number;
  neLat: number;
  neLng: number;
}

export async function listEventsFromSupabase(
  env: Env,
  options: {
    from: Date;
    until?: Date;
    limit: number;
    maxPriority?: number;
    seriesId?: string;
    guide?: "free" | "lights";
    includeOngoing?: boolean;
    seriesOffset?: number;
    offset?: number;
    requireCoords?: boolean;
    bounds?: MapBounds;
  }
): Promise<EventListResponse> {
  const { url, key } = getSupabaseConfig(env);
  const filters: Record<string, string> = {
    status: `in.(${scheduledStatuses.join(",")})`,
    start_ts: `gte.${options.from.toISOString()}`,
    order: "priority.asc,start_ts.asc,id.asc",
    limit: String(options.limit + 1)
  };

  // Only fixed server-side predicates. The guide still checks admission evidence.
  if (options.guide === "free") filters.is_free = "eq.true";
  if (options.guide === "lights") filters.title = 'in.("ZooLights","Christmas Tree Lane")';

  if (options.maxPriority !== undefined) {
    filters.priority = `lte.${options.maxPriority}`;
  }

  if (options.offset !== undefined) {
    filters.offset = String(options.offset);
  }

  if (options.seriesId) {
    filters.series_id = `eq.${options.seriesId}`;
    filters.order = "start_ts.asc,id.asc";
    filters.offset = String(options.seriesOffset ?? 0);
    // One lookahead row distinguishes a full last page from another page.
    filters.limit = String(options.limit + 1);
  }

  const params = createEventParams(filters);

  if (options.includeOngoing) {
    const since = options.from.toISOString();
    params.delete("start_ts");
    params.set("or", `(start_ts.gte.${since},end_ts.gt.${since})`);
  }
  if (options.until) {
    params.append("start_ts", `lt.${options.until.toISOString()}`);
  }

  const rows = await fetchEventRows(url, key, params);
  const mapped = rows.slice(0, options.limit).map(mapEventRow);
  const { items, omittedNoCoords } = filterMapEvents(mapped, options);

  return {
    items,
    nextCursor: rows.length > options.limit
      ? String((options.seriesOffset ?? options.offset ?? 0) + options.limit)
      : null,
    generatedAt: new Date().toISOString(),
    ...(omittedNoCoords > 0 ? { meta: { omittedNoCoords } } : {})
  };
}

function filterMapEvents(
  items: EventListItem[],
  options: { requireCoords?: boolean; bounds?: MapBounds; limit: number }
): { items: EventListItem[]; omittedNoCoords: number } {
  let omittedNoCoords = 0;
  const filtered = items.filter((item) => {
    const { lat, lng } = item.venue;
    const hasCoords = lat != null && lng != null;
    if (options.requireCoords && !hasCoords) {
      omittedNoCoords += 1;
      return false;
    }
    if (options.bounds && hasCoords && lat != null && lng != null) {
      const { swLat, swLng, neLat, neLng } = options.bounds;
      if (lat < swLat || lat > neLat || lng < swLng || lng > neLng) {
        return false;
      }
    }
    return true;
  });

  return {
    items: filtered.slice(0, options.limit),
    omittedNoCoords
  };
}

export async function getEventFromSupabase(env: Env, slug: string): Promise<EventDetailResponse | null> {
  const { url, key } = getSupabaseConfig(env);
  const params = createEventParams({
    slug: `eq.${slug}`,
    status: `in.(${scheduledStatuses.join(",")})`,
    limit: "1"
  });
  const rows = await fetchEventRows(url, key, params);
  let [row] = rows;

  if (!row) {
    // A merged duplicate retains its ID, source evidence and old URL. Only a
    // verified internal pointer may resolve it to the surviving publication.
    const archived = await fetchEventRows(url, key, createEventParams({
      slug: `eq.${slug}`, status: "eq.superseded", limit: "1"
    }));
    const refs = archived[0]?.source_refs;
    const target = refs && typeof refs === "object" && !Array.isArray(refs)
      ? (refs as Record<string, unknown>).canonical_event_id : undefined;
    if (typeof target !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(target)) return null;
    [row] = await fetchEventRows(url, key, createEventParams({
      id: `eq.${target}`, status: `in.(${scheduledStatuses.join(",")})`, limit: "1"
    }));
    if (!row) return null;
  }

  const item = mapEventRow(row);
  const galleryImages = await fetchImagesByIds(url, key, item.event.galleryImageIds);

  let seriesEvents: EventListItem[] | undefined;
  if (row.series_id) {
    const siblingParams = createEventParams({
      series_id: `eq.${row.series_id}`,
      status: `in.(${scheduledStatuses.join(",")})`,
      id: `neq.${row.id}`,
      start_ts: `gte.${new Date().toISOString()}`,
      order: "start_ts.asc",
      limit: "20"
    });
    const siblingRows = await fetchEventRows(url, key, siblingParams);
    const mapped = siblingRows.map(mapEventRow);
    if (mapped.length > 0) {
      seriesEvents = mapped;
    }
  }

  const dayIso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date(item.event.startTs));

  const relatedParams = createEventParams({
    status: `in.(${scheduledStatuses.join(",")})`,
    id: `neq.${row.id}`,
    start_ts: `gte.${pacificStartOfDay(dayIso).toISOString()}`,
    order: "priority.asc,start_ts.asc",
    limit: "12"
  });
  relatedParams.append("start_ts", `lt.${pacificEndOfDay(dayIso).toISOString()}`);

  const relatedRows = await fetchEventRows(url, key, relatedParams);
  const relatedEvents = relatedRows.map(mapEventRow).slice(0, 8);

  return {
    ...item,
    galleryImages,
    relatedEvents,
    ...(seriesEvents ? { seriesEvents } : {})
  };
}

export async function getVenueFromSupabase(env: Env, slug: string): Promise<VenueDetailResponse | null> {
  const { url, key } = getSupabaseConfig(env);
  const params = new URLSearchParams({
    select: "id,slug,name,address,city,neighborhood,lat,lng,capacity,website,phone,socials,hero_image_id,description,primary_category,created_at,updated_at",
    slug: `eq.${slug}`,
    limit: "1"
  });

  const response = await fetch(`${url}/rest/v1/venues?${params}`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    const body = await response.text();
    throw new SupabaseEventsError(`Supabase venues query failed with ${response.status}: ${body}`);
  }

  const rows = (await response.json()) as SupabaseVenueRow[];
  const [venueRow] = rows;
  if (!venueRow) {
    return null;
  }

  const venue = mapVenue(venueRow);
  const now = new Date();
  const eventParams = createEventParams({
    venue_id: `eq.${venue.id}`,
    status: `in.(${scheduledStatuses.join(",")})`,
    start_ts: `gte.${now.toISOString()}`,
    order: "start_ts.asc,id.asc",
    limit: "200"
  });
  const eventRows: SupabaseEventRow[] = [];
  for (;;) {
    eventParams.set("offset", String(eventRows.length));
    const batch = await fetchEventRows(url, key, eventParams);
    eventRows.push(...batch);
    if (batch.length < 200) break;
  }
  return {
    venue,
    upcomingEvents: eventRows.map(mapEventRow)
  };
}

/** Public plan resolution deliberately excludes internal notes and hidden listings. */
export async function planRows(env:Env,ids:string[]){
 if(!ids.length)return [];
 const {url,key}=getSupabaseConfig(env);
 return fetchEventRows(url,key,new URLSearchParams({
  select:"id,status,slug,start_ts,title,source_refs",
  id:"in.("+ids.join(",")+")",status:"in.(scheduled,postponed,sold_out,cancelled,inferred_cancelled,superseded)",
  limit:String(ids.length)
 }));
}

export async function listEventsByIds(env: Env, ids: string[]): Promise<EventListItem[]> {
  if (ids.length === 0) {
    return [];
  }

  const { url, key } = getSupabaseConfig(env);
  const params = createEventParams({
    id: `in.(${ids.join(",")})`,
    limit: String(ids.length)
  });

  const rows = await fetchEventRows(url, key, params);
  const items = rows.map(mapEventRow);
  const byId = new Map(items.map((item) => [item.event.id, item]));
  return ids.flatMap((id) => {
    const item = byId.get(id);
    return item ? [item] : [];
  });
}

export type AdminPublishedEventsScope = "future" | "past" | "all";

export async function listPublishedEventsForAdmin(
  env: Env,
  options: {
    limit: number;
    offset: number;
    scope: AdminPublishedEventsScope;
    q?: string;
  }
): Promise<{ items: EventListItem[]; total: number }> {
  const { url, key } = getSupabaseConfig(env);
  const now = new Date();
  const filters: Record<string, string> = {
    status: `in.(${scheduledStatuses.join(",")})`,
    limit: String(options.limit),
    offset: String(options.offset)
  };

  if (options.scope === "future") {
    filters.start_ts = `gte.${now.toISOString()}`;
    filters.order = "start_ts.asc,priority.asc";
  } else if (options.scope === "past") {
    filters.start_ts = `lt.${now.toISOString()}`;
    filters.order = "start_ts.desc,priority.asc";
  } else {
    filters.order = "start_ts.desc,priority.asc";
  }

  const trimmedQuery = options.q?.trim() ?? "";
  if (trimmedQuery.length >= 2) {
    filters.title = `ilike.*${trimmedQuery.replace(/[%_]/g, "")}*`;
  }

  const { rows, total } = await fetchEventRowsWithTotal(url, key, createEventParams(filters));
  return { items: rows.map(mapEventRow), total };
}

export async function searchVenuesFromSupabase(
  env: Env,
  options: { q: string; limit: number }
): Promise<Venue[]> {
  const { url, key } = getSupabaseConfig(env);
  const params = new URLSearchParams({
    select: "id,slug,name,address,city,neighborhood,lat,lng,capacity,website,phone,socials,hero_image_id,description,primary_category,created_at,updated_at",
    name: `ilike.*${options.q.replace(/[%_]/g, "")}*`,
    order: "name.asc",
    limit: String(options.limit)
  });

  const response = await fetch(`${url}/rest/v1/venues?${params}`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    const body = await response.text();
    throw new SupabaseEventsError(`Supabase venues query failed with ${response.status}: ${body}`);
  }

  const rows = (await response.json()) as SupabaseVenueRow[];
  return rows.map(mapVenue);
}

export async function searchArtistsFromSupabase(
  env: Env,
  options: { q: string; limit: number }
): Promise<Array<{ id: string; slug: string; name: string }>> {
  const { url, key } = getSupabaseConfig(env);
  const params = new URLSearchParams({
    select: "id,slug,name",
    name: `ilike.*${options.q.replace(/[%_]/g, "")}*`,
    order: "name.asc",
    limit: String(options.limit)
  });

  const response = await fetch(`${url}/rest/v1/artists?${params}`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    const body = await response.text();
    throw new SupabaseEventsError(`Supabase artists query failed with ${response.status}: ${body}`);
  }

  return (await response.json()) as Array<{ id: string; slug: string; name: string }>;
}

export async function searchEventsFromSupabase(
  env: Env,
  options: { q: string; limit: number; from?: Date }
): Promise<EventListItem[]> {
  const { url, key } = getSupabaseConfig(env);
  const filters: Record<string, string> = {
    status: `in.(${scheduledStatuses.join(",")})`,
    title: `ilike.*${options.q.replace(/[%_]/g, "")}*`,
    order: "start_ts.asc",
    limit: String(options.limit)
  };

  if (options.from) {
    filters.start_ts = `gte.${options.from.toISOString()}`;
  }

  const rows = await fetchEventRows(url, key, createEventParams(filters));
  return rows.map(mapEventRow);
}

function getSupabaseConfig(env: Env) {
  const url = env.SUPABASE_URL?.replace(/\/$/, "");
  const key = env.SUPABASE_SERVICE_ROLE_KEY ?? env.SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new SupabaseEventsError("Supabase URL and key are required before the events API can read data.", 503);
  }

  return { url, key };
}

function createEventParams(filters: Record<string, string>) {
  return new URLSearchParams({
    select: [
      "id",
      "slug",
      "source",
      "source_event_id",
      "source_refs",
      "title",
      "description_html",
      "description_text",
      "posted_at",
      "last_verified_at",
      "source_sync_id",
      "venue_id",
      "start_ts",
      "end_ts",
      "timezone",
      "doors_ts",
      "category",
      "subcategories",
      "tags",
      "price_min",
      "price_max",
      "currency",
      "is_free",
      "ticket_url",
      "age_restriction",
      "status",
      "hero_image_id",
      "gallery_image_ids",
      "primary_artist_id",
      "all_artist_ids",
      "external_url",
      "dedupe_hash",
      "confidence_score",
      "last_seen_at",
      "priority",
      "series_id",
      "series_name",
      "lineup",
      "map_pin_emoji",
      "created_at",
      "updated_at",
      "venue:venues(id,slug,name,address,city,neighborhood,lat,lng,capacity,website,phone,socials,hero_image_id,description,primary_category,created_at,updated_at)",
      "hero_image:images(id,storage_key,cdn_url,width,height,blurhash,dominant_color,alt_text,source_url,license,created_at)"
    ].join(","),
    ...filters
  });
}

async function fetchEventRows(url: string, key: string, params: URLSearchParams) {
  const { rows } = await fetchEventRowsWithTotal(url, key, params);
  return rows;
}

async function fetchEventRowsWithTotal(
  url: string,
  key: string,
  params: URLSearchParams
): Promise<{ rows: SupabaseEventRow[]; total: number }> {
  const response = await fetch(`${url}/rest/v1/events?${params}`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: "application/json",
      Prefer: "count=exact"
    }
  });

  if (!response.ok) {
    const body = await response.text();
    throw new SupabaseEventsError(`Supabase events query failed with ${response.status}: ${body}`);
  }

  const rows = (await response.json()) as SupabaseEventRow[];
  const contentRange = response.headers.get("content-range");
  const total = parseContentRangeTotal(contentRange, rows.length);
  return { rows, total };
}

function parseContentRangeTotal(contentRange: string | null, fallback: number): number {
  if (!contentRange) {
    return fallback;
  }
  const slash = contentRange.lastIndexOf("/");
  if (slash < 0) {
    return fallback;
  }
  const totalPart = contentRange.slice(slash + 1);
  const parsed = Number(totalPart);
  return Number.isFinite(parsed) ? parsed : fallback;
}

async function fetchImagesByIds(url: string, key: string, ids: string[]): Promise<ImageAsset[]> {
  if (ids.length === 0) {
    return [];
  }

  const params = new URLSearchParams({
    select: "id,storage_key,cdn_url,width,height,blurhash,dominant_color,alt_text,source_url,license,created_at",
    id: `in.(${ids.join(",")})`
  });
  const response = await fetch(`${url}/rest/v1/images?${params}`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    const body = await response.text();
    throw new SupabaseEventsError(`Supabase images query failed with ${response.status}: ${body}`);
  }

  const rows = await response.json() as SupabaseImageRow[];
  const imagesById = new Map(rows.map((row) => [row.id, mapImage(row)]));
  return ids.flatMap((id) => imagesById.get(id) ?? []);
}

function mapEventRow(row: SupabaseEventRow): EventListItem {
  if (!row.venue) {
    throw new SupabaseEventsError(`Event ${row.id} is missing its venue relationship.`);
  }

  const lineup = parseLineup(row.lineup);

  const event: Event = {
    id: row.id,
    slug: row.slug,
    source: toEventSource(row.source),
    sourceRefs: toStringRecord(row.source_refs),
    title: row.title,
    venueId: row.venue_id,
    startTs: row.start_ts,
    timezone: row.timezone ?? "America/Los_Angeles",
    category: toEventCategory(row.category),
    subcategories: row.subcategories ?? [],
    tags: row.tags ?? [],
    currency: row.currency ?? "USD",
    status: toEventStatus(row.status),
    galleryImageIds: row.gallery_image_ids ?? [],
    allArtistIds: row.all_artist_ids ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ...(row.source_event_id ? { sourceEventId: row.source_event_id } : {}),
    ...(row.description_html ? { descriptionHtml: row.description_html } : {}),
    ...(row.description_text ? { descriptionText: row.description_text } : {}),
    ...(row.posted_at ? { postedAt: row.posted_at } : {}),
    ...(row.last_verified_at ? { lastVerifiedAt: row.last_verified_at } : {}),
    ...(row.source_sync_id ? { sourceSyncId: row.source_sync_id } : {}),
    ...(row.end_ts ? { endTs: row.end_ts } : {}),
    ...(row.doors_ts ? { doorsTs: row.doors_ts } : {}),
    ...(row.price_min !== null ? { priceMin: toNumber(row.price_min) } : {}),
    ...(row.price_max !== null ? { priceMax: toNumber(row.price_max) } : {}),
    ...(row.is_free !== null ? { isFree: row.is_free } : {}),
    ...(row.ticket_url ? { ticketUrl: row.ticket_url } : {}),
    ...(row.age_restriction ? { ageRestriction: row.age_restriction } : {}),
    ...(row.hero_image_id ? { heroImageId: row.hero_image_id } : {}),
    ...(row.primary_artist_id ? { primaryArtistId: row.primary_artist_id } : {}),
    ...(row.external_url ? { externalUrl: row.external_url } : {}),
    ...(row.dedupe_hash ? { dedupeHash: row.dedupe_hash } : {}),
    ...(row.confidence_score !== null ? { confidenceScore: row.confidence_score } : {}),
    ...(row.last_seen_at ? { lastSeenAt: row.last_seen_at } : {}),
    priority: row.priority ?? EVENT_PRIORITY_DEFAULT,
    ...(row.series_id ? { seriesId: row.series_id } : {}),
    ...(row.series_name ? { seriesName: row.series_name } : {}),
    ...(lineup ? { lineup } : {}),
    ...(row.map_pin_emoji != null && row.map_pin_emoji !== ""
      ? { mapPinEmoji: row.map_pin_emoji }
      : {})
  };

  const venue = mapVenue(row.venue);
  const heroImage = row.hero_image ? mapImage(row.hero_image) : undefined;

  return heroImage ? { event, venue, heroImage } : { event, venue };
}

function mapVenue(row: SupabaseVenueRow): Venue {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    city: row.city,
    socials: toStringRecord(row.socials),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ...(row.address ? { address: row.address } : {}),
    ...(row.neighborhood ? { neighborhood: row.neighborhood } : {}),
    ...(row.lat !== null ? { lat: row.lat } : {}),
    ...(row.lng !== null ? { lng: row.lng } : {}),
    ...(row.capacity !== null ? { capacity: row.capacity } : {}),
    ...(row.website ? { website: row.website } : {}),
    ...(row.phone ? { phone: row.phone } : {}),
    ...(row.hero_image_id ? { heroImageId: row.hero_image_id } : {}),
    ...(row.description ? { description: row.description } : {}),
    ...(row.primary_category ? { primaryCategory: toEventCategory(row.primary_category) } : {})
  };
}

function mapImage(row: SupabaseImageRow): ImageAsset {
  return {
    id: row.id,
    storageKey: row.storage_key,
    cdnUrl: row.cdn_url,
    width: row.width ?? 0,
    height: row.height ?? 0,
    createdAt: row.created_at,
    ...(row.blurhash ? { blurhash: row.blurhash } : {}),
    ...(row.dominant_color ? { dominantColor: row.dominant_color } : {}),
    ...(row.alt_text ? { altText: row.alt_text } : {}),
    ...(row.source_url ? { sourceUrl: row.source_url } : {}),
    ...(row.license ? { license: row.license } : {})
  };
}

function toEventCategory(value: string | null): EventCategory {
  return eventCategories.includes(value as EventCategory) ? value as EventCategory : "community";
}

function toEventStatus(value: string | null): EventStatus {
  return validStatuses.includes(value as EventStatus) ? value as EventStatus : "scheduled";
}

function toStringRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value).flatMap(([key, recordValue]) =>
      typeof recordValue === "string" ? [[key, recordValue]] : []
    )
  );
}

function toNumber(value: number | string) {
  return typeof value === "number" ? value : Number(value);
}

export interface SitemapEntry {
  loc: string;
  lastmod: string;
}

const SITEMAP_SITE_ORIGIN = "https://whatupfresno.com";

type SitemapEventRow = {
  slug: string;
  updated_at: string;
  venue: { slug: string; updated_at: string } | null;
};

export async function listSitemapEntries(env: Env): Promise<SitemapEntry[]> {
  const today = new Date().toISOString().slice(0, 10);
  const entries = new Map<string, string>([
    [`${SITEMAP_SITE_ORIGIN}/`, today],
    [`${SITEMAP_SITE_ORIGIN}/calendar`, today],
    [`${SITEMAP_SITE_ORIGIN}/map`, today],
    [`${SITEMAP_SITE_ORIGIN}/privacy`, today]
  ]);

  entries.set(SITEMAP_SITE_ORIGIN+"/free",today);
  if(Date.now()<Date.parse("2027-01-04T08:00:00Z"))entries.set(SITEMAP_SITE_ORIGIN+"/guide/lights",today);
  const { url, key } = getSupabaseConfig(env);
  const params = new URLSearchParams({
    select: "slug,updated_at,venue:venues(slug,updated_at)",
    status: `in.(${scheduledStatuses.join(",")})`,
    start_ts: `gte.${new Date().toISOString()}`,
    order: "start_ts.asc",
    limit: "5000"
  });

  const response = await fetch(`${url}/rest/v1/events?${params}`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    const body = await response.text();
    throw new SupabaseEventsError(`Supabase sitemap query failed with ${response.status}: ${body}`);
  }

  const rows = (await response.json()) as SitemapEventRow[];
  for (const row of rows) {
    entries.set(`${SITEMAP_SITE_ORIGIN}/event/${row.slug}`, row.updated_at.slice(0, 10));
    if (row.venue?.slug) {
      const venueLoc = `${SITEMAP_SITE_ORIGIN}/venue/${row.venue.slug}`;
      const venueLastmod = row.venue.updated_at.slice(0, 10);
      const existing = entries.get(venueLoc);
      if (!existing || venueLastmod > existing) {
        entries.set(venueLoc, venueLastmod);
      }
    }
  }

  return [...entries.entries()].map(([loc, lastmod]) => ({ loc, lastmod }));
}
