import { validPlan, type Plan } from "./plans";
import { areas, inArea } from "@/lib/area";
import { eventCategories } from "@fresno-events/shared";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  addDaysToIsoDate,
  pacificTodayIso,
  pacificStartOfDay,
  resolvePacificDateWindow,
  type EventListItem
} from "@fresno-events/shared";
import { FilterChip } from "@/components/FilterChip";
import { SelectableEventRow } from "@/components/SelectableEventRow";
import { WeekBlockHeader } from "@/components/WeekBlockHeader";
import { useBrowseEventSelect } from "@/hooks/useIsMobile";
import { UpcomingDetailPanel } from "@/features/upcoming-events/UpcomingDetailPanel";
import patterns from "@/styles/patterns.module.css";
import ui from "./WeekendSchedule.module.css";
import { EventMap } from "@/features/event-map/EventMap";
import { usePacificDay } from "@/hooks/usePacificDay";
import { toEventRowViewModel } from "@/lib/event-view-model";
import { formatPacificDateLong } from "@/lib/pacific-time";
import { deriveEventTimeStatus } from "@/lib/event-time";
import { listWeekEvents } from "@/services/events.service";
import { eventIsFree } from "@/lib/event-price.utils";
import styles from "./Discovery.module.css";

type Options = {
  area?: string;
  friday?: string;
  day?: string;
  free?: boolean;
  picks?: boolean;
  category?: string;
  view?: "map";
};
export function weekendSearch(raw: Record<string, unknown>): Options {
  const out: Options = {};
  const friday = String(raw.friday);
  if (
    /^20\d\d-\d\d-\d\d$/.test(friday) &&
    new Date(friday).getUTCDay() === 5 &&
    addDaysToIsoDate(friday, 0) === friday
  )
    out.friday = friday;
  if (typeof raw.day === "string" && ["Fri", "Sat", "Sun"].includes(raw.day)) out.day = raw.day;
  if (typeof raw.area === "string" && areas.includes(raw.area)) out.area = raw.area;
  if (raw.view === "map") out.view = "map";
  if (raw.free === true || raw.free === "true") out.free = true;
  if (raw.picks === true || raw.picks === "true") out.picks = true;
  if (typeof raw.category === "string" && eventCategories.some((c) => c === raw.category))
    out.category = raw.category;
  return out;
}

export function homeSearch(raw: Record<string, unknown>): Options & { scope?: "today" | "weekend"; plan?: Plan } {
  if (!raw.scope && validPlan(raw.plan)) return { plan: raw.plan };
  if (raw.scope === "weekend") return { ...weekendSearch(raw), scope: "weekend" };
  return raw.scope === "today" ? { scope: "today" } : {};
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
    <div data-testid="schedule" className={styles.list}>
      {items.map((item) => (
        <div key={item.event.id}>
          {item.event.status !== "scheduled" && (
            <strong>{item.event.status === "sold_out" ? "Sold out" : "Postponed"}</strong>
          )}
          <SelectableEventRow event={toEventRowViewModel(item)} linkRows />
        </div>
      ))}
    </div>
  );
}

export function WeekendSchedule({ filters }: { filters: Options }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const handleSelect = useBrowseEventSelect({ onSelectInSplit: setSelectedId });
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
  const grouped = days.map((day) => ({
    ...day,
    items: items.filter(({ event }) => {
      const date = pacificTodayIso(new Date(event.startTs));
      return (date < friday ? friday : date) === day.iso;
    })
  }));
  const selected = grouped.filter((day) => !filters.day || day.name === filters.day);
  const matches = selected.flatMap((day) => day.items);
  const picks = filters.picks ? new Set(weekendPicks(matches).map((x) => x.event.id)) : null;
  const visible = matches.filter((x) => !picks || picks.has(x.event.id));
  const detail =
    visible.find((x) => x.event.id === selectedId) ??
    visible.find((x) => pacificTodayIso(new Date(x.event.startTs)) >= today) ??
    visible[0];
  const pins = visible.filter(({ venue }) => venue.lat != null && venue.lng != null);
  function change(patch: Record<string, unknown>) {
    setMessage("");
    void navigate({
      to: "/",
      search: { ...weekendSearch({ ...filters, friday, ...patch }), scope: "weekend" },
      resetScroll: false
    });
  }
  async function share() {
    const url = new URL(location.href);
    url.searchParams.set("friday", friday);
    url.hash = "upcoming";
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
  const pinCount = new Set(pins.map((x) => x.venue.id)).size;
  const canReset =
    filters.free || filters.day || filters.area || filters.category || filters.view || filters.picks;
  return (
    <div data-testid="weekend-schedule" className={ui.schedule}>
      <div className={ui.heading}>
        <strong>
          {formatPacificDateLong(friday)} – {formatPacificDateLong(days[2]!.iso)}
        </strong>
        <div className={ui.actions}>
          <button data-testid="weekend-schedule-change"
            onClick={() =>
              change({ friday: friday === current ? addDaysToIsoDate(current, 7) : current, day: null })
            }
          >
            {friday === current ? "Next weekend →" : "This weekend"}
          </button>
          <button data-testid="weekend-schedule-share" onClick={share}>Share weekend</button>
        </div>
      </div>
      {message && <output>{message}</output>}
      {query.isError && (
        <p role="alert" data-testid="weekend-schedule-error">
          {visible.length ? "Could not refresh the weekend. Showing previous results." : "Schedule unavailable."}{" "}
          <button data-testid="weekend-schedule-retry" type="button" onClick={() => void query.refetch()}>Retry</button>
        </p>
      )}
      {query.isLoading ? (
        <p>Loading events…</p>
      ) : query.isError && !visible.length ? null : (
        <>
          <div className={ui.days} role="group" aria-label="Days">
            <FilterChip active={!filters.day} onClick={() => change({ day: null })}>
              All {items.length}
            </FilterChip>
            {grouped.map((d) => (
              <FilterChip
                key={d.name}
                active={filters.day === d.name}
                onClick={() => change({ day: d.name })}
              >
                {d.name} {d.items.length}
              </FilterChip>
            ))}
          </div>
          <div className={ui.refine}>
            <select data-testid="weekend-schedule-area"
              aria-label="Area"
              value={filters.area ?? ""}
              onChange={(e) => change({ area: e.target.value })}
            >
              <option value="">All areas</option>
              {areas.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <select data-testid="weekend-schedule-category"
              aria-label="Category"
              value={filters.category ?? ""}
              onChange={(e) => change({ category: e.target.value })}
            >
              <option value="">All categories</option>
              {eventCategories.map((x) => (
                <option key={x} value={x}>
                  {x === "food_drink" ? "Food & drink" : x.charAt(0).toUpperCase() + x.slice(1)}
                </option>
              ))}
            </select>
            <FilterChip active={!!filters.free} onClick={() => change({ free: !filters.free })}>
              Free
            </FilterChip>
            <FilterChip active={!!filters.picks} onClick={() => change({ picks: !filters.picks })}>
              Top picks
            </FilterChip>
            <FilterChip active={!!filters.view} onClick={() => change({ view: filters.view ? null : "map" })}>
              {filters.view ? "List" : "Map"}
            </FilterChip>
            {canReset && (
              <button data-testid="weekend-schedule-reset"
                className={ui.reset}
                onClick={() =>
                  change({ day: null, area: null, category: null, free: false, picks: false, view: null })
                }
              >
                Reset
              </button>
            )}
          </div>
          {filters.area && <small>Only venues with reviewed addresses and map pins are included.</small>}
          {!visible.length ? (
            <p>No matches. Try another day or reset the filters.</p>
          ) : filters.view ? (
            <>
              <p>
                {visible.length} event{visible.length !== 1 ? "s" : ""} · {pinCount} pin
                {pinCount !== 1 ? "s" : ""}
                {visible.length > pins.length
                  ? " · " + (visible.length - pins.length) + " without coordinates"
                  : ""}
              </p>
              {pins.length > 0 && (
                <div className={styles.map}>
                  <EventMap items={pins} />
                </div>
              )}
            </>
          ) : (
            <div className={patterns.browseSplit}>
              <div className={ui.list}>
                {selected.map((day) => {
                  const rows = day.items.filter((x) => !picks || picks.has(x.event.id));
                  if (!rows.length) return null;
                  const label = formatPacificDateLong(day.iso);
                  const count = rows.length + (rows.length === 1 ? " event" : " events");
                  const list = (
                    <div className={patterns.list}>
                      {rows.map((item) => {
                        const row = toEventRowViewModel(item);
                        return (
                          <SelectableEventRow
                            key={row.id}
                            event={row}
                            isSelected={detail?.event.id === row.id}
                            isLive={row.isLive}
                            onSelect={handleSelect}
                          />
                        );
                      })}
                    </div>
                  );
                  return day.iso < today && !filters.day ? (
                    <details key={day.iso}>
                      <summary>
                        {label} · {count}
                      </summary>
                      {list}
                    </details>
                  ) : (
                    <section key={day.iso}>
                      <WeekBlockHeader label={label.toUpperCase()} dateLabel={count} />
                      {list}
                    </section>
                  );
                })}
              </div>
              <div className={patterns.detailCol}>
                <UpcomingDetailPanel event={detail ? toEventRowViewModel(detail) : null} />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
