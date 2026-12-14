import { areas, inArea } from "@/lib/area";
import { eventCategories } from "@fresno-events/shared";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearch, useNavigate } from "@tanstack/react-router";
import {
  addDaysToIsoDate,
  pacificTodayIso,
  pacificStartOfDay,
  resolvePacificDateWindow,
  type EventListItem
} from "@fresno-events/shared";
import { PageChrome } from "@/components/PageChrome";
import { EventRow } from "@/components/EventRow";
import { EventMap } from "@/features/event-map/EventMap";
import { usePacificDay } from "@/hooks/usePacificDay";
import { useSeoHead } from "@/lib/seo/useSeoHead";
import { toEventRowViewModel } from "@/lib/event-view-model";
import { formatPacificDateLong } from "@/lib/pacific-time";
import { formatShortTime, deriveEventTimeStatus } from "@/lib/event-time";
import { listWeekEvents } from "@/services/events.service";
import { eventIsFree } from "@/lib/event-price.utils";
import styles from "./Discovery.module.css";

type Options = {
  area?: string;
  friday?: string;
  day?: string;
  free?: boolean;
  category?: string;
  view?: "map";
};
export function weekendSearch(raw: Record<string, unknown>): Options {
  const out: Options = {};
  const friday = String(raw.friday);
  if (
    /^20\d\d-\d\d-\d\d$/.test(friday) &&
    addDaysToIsoDate(friday, 0) === friday &&
    new Date(friday).getUTCDay() === 5
  )
    out.friday = friday;
  if (typeof raw.day === "string" && ["Fri", "Sat", "Sun"].includes(raw.day)) out.day = raw.day;
  if (typeof raw.area === "string" && areas.includes(raw.area)) out.area = raw.area;
  if (raw.view === "map") out.view = "map";
  if (raw.free === true || raw.free === "true") out.free = true;
  if (typeof raw.category === "string" && /^[a-z_]{2,20}$/.test(raw.category)) out.category = raw.category;
  return out;
}

export function weekendPicks(items: EventListItem[]) {
  const seen = new Set<string>();
  return [...items]
    .sort((a, b) => a.event.priority - b.event.priority)
    .filter(({ event, venue }) => {
      const key = event.seriesId || venue.id + ":" + event.title.toLowerCase();
      if (
        event.status !== "scheduled" ||
        seen.has(key) ||
        deriveEventTimeStatus(event.startTs, event.endTs) === "past"
      )
        return false;
      seen.add(key);
      return true;
    })
    .slice(0, 3);
}

export function Schedule({ items }: { items: EventListItem[] }) {
  return (
    <div className={styles.list}>
      {items.map((item) => (
        <div key={item.event.id}>
          {item.event.status !== "scheduled" && (
            <strong>{item.event.status === "sold_out" ? "Sold out" : "Postponed"}</strong>
          )}
          <EventRow forceVisible event={toEventRowViewModel(item)} slug={item.event.slug} />
        </div>
      ))}
    </div>
  );
}

export function WeekendPage() {
  const filters = useSearch({ from: "/this-weekend" });
  const navigate = useNavigate();
  const today = usePacificDay();
  const current = resolvePacificDateWindow("thisWeekend", pacificStartOfDay(today)).fromIso;
  const friday = filters.friday ?? current;
  const days = ["Fri", "Sat", "Sun"].map((name, i) => ({ name, iso: addDaysToIsoDate(friday, i) }));
  const [message, setMessage] = useState("");
  const query = useQuery({
    queryKey: ["weekend", friday],
    queryFn: ({ signal }) =>
      listWeekEvents({
        from: pacificStartOfDay(friday),
        until: pacificStartOfDay(addDaysToIsoDate(friday, 3)),
        signal
      }),
    staleTime: 60000
  });
  useSeoHead({
    title: "This weekend in Fresno | What Up Fresno",
    description:
      "Find Friday, Saturday and Sunday plans in Fresno and Clovis. Browse by day, venue and admission.",
    canonicalPath: "/this-weekend"
  });
  const items = (query.data?.items ?? [])
    .filter(
      ({ event, venue }) =>
        inArea(venue, filters.area) &&
        (!filters.free || eventIsFree(event)) &&
        (!filters.category || filters.category === event.category)
    )
    .sort(
      (a, b) =>
        Date.parse(a.event.startTs) - Date.parse(b.event.startTs) || a.event.id.localeCompare(b.event.id)
    );
  const onDay = (iso: string) =>
    items.filter(({ event }) => [friday, pacificTodayIso(new Date(event.startTs))].sort().at(-1) === iso);
  const selected = days.filter((day) => !filters.day || filters.day === day.name);
  const visible = selected.flatMap((day) => onDay(day.iso));
  const picks = weekendPicks(visible);
  const pins = visible.filter(({ venue }) => venue.lat != null && venue.lng != null);
  function change(patch: Record<string, unknown>) {
    setMessage("");
    void navigate({
      to: "/this-weekend",
      search: weekendSearch({ ...filters, friday, ...patch }),
      resetScroll: false
    });
  }
  async function share() {
    const url = new URL(location.href);
    url.searchParams.set("friday", friday);
    try {
      if (navigator.share) await navigator.share({ url: url.href });
      else {
        await navigator.clipboard.writeText(url.href);
        setMessage("Link copied");
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setMessage(url.href);
    }
  }
  const past = days[2]!.iso < today;
  return (
    <PageChrome mobileNav={{ variant: "day", title: "WEEKEND" }}>
      <main className={styles.page}>
        <header className={styles.banner}>
          <span>
            {past ? "Past weekend" : friday === current ? "This weekend" : "Weekend plans"} · Fresno &amp;
            Clovis
          </span>
          <h1>
            {formatPacificDateLong(friday)} – {formatPacificDateLong(days[2]!.iso)}
          </h1>
          <div className={styles.controls}>
            <button
              onClick={() =>
                change({ friday: friday === current ? addDaysToIsoDate(current, 7) : current, day: null })
              }
            >
              {friday === current ? "Next weekend →" : "This weekend"}
            </button>
            <button onClick={share}>Share weekend</button>
          </div>
          <output>{message}</output>
        </header>
        {query.isLoading ? (
          <p>Loading showtimes…</p>
        ) : query.error ? (
          <p>
            Schedule unavailable. <button onClick={() => query.refetch()}>Retry</button>
          </p>
        ) : (
          <>
            <div className={styles.controls} aria-label="Days">
              <button aria-pressed={!filters.day} onClick={() => change({ day: null })}>
                All {items.length}
              </button>
              {days.map(({ name, iso }) => (
                <button key={name} aria-pressed={filters.day === name} onClick={() => change({ day: name })}>
                  {name} {onDay(iso).length}
                </button>
              ))}
            </div>
            <div className={styles.controls}>
              <button aria-pressed={!!filters.free} onClick={() => change({ free: !filters.free })}>
                Free
              </button>
              {["family", "music"].map((category) => (
                <button
                  key={category}
                  aria-pressed={filters.category === category}
                  onClick={() => change({ category: filters.category === category ? null : category })}
                >
                  {category === "family" ? "Family" : "Music"}
                </button>
              ))}
              <button
                aria-pressed={!!filters.view}
                onClick={() => change({ view: filters.view ? null : "map" })}
              >
                {filters.view ? "List" : "Map"}
              </button>
              <select
                aria-label="Area"
                value={filters.area ?? ""}
                onChange={(e) => change({ area: e.target.value })}
              >
                <option value="">All areas</option>
                {areas.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <select
                aria-label="Category"
                value={filters.category ?? ""}
                onChange={(e) => change({ category: e.target.value })}
              >
                <option value="">All categories</option>
                {eventCategories.map((x) => (
                  <option key={x} value={x}>
                    {x.replace("_", " ")}
                  </option>
                ))}
              </select>
              <button
                onClick={() => change({ day: null, area: null, category: null, free: false, view: null })}
              >
                Reset ({[filters.day, filters.area, filters.free, filters.category].filter(Boolean).length})
              </button>
            </div>
            {filters.area && <small>Only venues with reviewed addresses and map pins are included.</small>}
            {!visible.length ? <p>No matches. Try another day or reset the filters.</p> : null}
            {filters.view ? (
              <>
                <p>
                  {visible.length} events · {new Set(pins.map((x) => x.venue.id)).size} pins ·{" "}
                  {visible.length - pins.length} without coordinates
                </p>
                {pins.length > 0 && (
                  <div className={styles.map}>
                    <EventMap items={pins} />
                  </div>
                )}
              </>
            ) : (
              picks.length > 0 && (
                <>
                  <h2>Weekend picks</h2>
                  <div className={styles.picks}>
                    {picks.map(({ event, venue }) => (
                      <Link key={event.id} to="/event/$slug" params={{ slug: event.slug }}>
                        <small>
                          {formatPacificDateLong(pacificTodayIso(new Date(event.startTs)))} ·{" "}
                          {formatShortTime(event.startTs)}
                        </small>
                        <strong>{event.title}</strong>
                        {venue.name}
                      </Link>
                    ))}
                  </div>
                </>
              )
            )}
            {selected.map(({ iso }) => {
              const list = onDay(iso);
              if (!list.length) return null;
              const schedule = <Schedule items={list} />;
              const label = formatPacificDateLong(iso) + " · " + list.length + " events";
              return iso < today && !filters.day ? (
                <details key={iso}>
                  <summary>{label}</summary>
                  {schedule}
                </details>
              ) : (
                <section key={iso}>
                  <h2>{label}</h2>
                  {schedule}
                </section>
              );
            })}
          </>
        )}
      </main>
    </PageChrome>
  );
}
