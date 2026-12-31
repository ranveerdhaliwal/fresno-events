import { areas, inArea } from "@/lib/area";
import { eventIsFree } from "@/lib/event-price.utils";
import { WeekendLink } from "@/features/discovery/WeekendLink";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { usePacificDay } from "@/hooks/usePacificDay";
import { listWeekEvents } from "@/services/events.service";

import { PageChrome } from "@/components/PageChrome";
import { SectionTitle } from "@/components/SectionTitle";
import { SelectableEventRow } from "@/components/SelectableEventRow";
import { Text } from "@/components/Text";
import { filterOutPastItems } from "@/features/event-browse/active-ended-events.utils";
import { toEventRowViewModel } from "@/lib/event-view-model";
import type { DatePreset } from "@/lib/date-presets";
import { resolveDatePreset } from "@/lib/date-presets";
import { parseUrlFilters } from "@/lib/url-filters";
import { buildMapSeo } from "@/lib/seo/page-seo";
import { useSeoHead } from "@/lib/seo/useSeoHead";

import { EventMap } from "./EventMap";
import { EventMapFilters } from "./EventMapFilters";
import { EventMapPageSkeleton } from "./EventMapPageSkeleton";
import { filterEventsForMap } from "./EventMap.utils";
import styles from "./EventMap.module.css";

export function EventMapPage() {
  const initialFilters = parseUrlFilters(typeof window !== "undefined" ? window.location.search : "");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [q, setQ] = useState(initialFilters.q);
  const [datePreset, setDatePreset] = useState<DatePreset>(initialFilters.datePreset ?? "week");

  useSeoHead(buildMapSeo());
  const [area, setArea] = useState("");
  const [free, setFree] = useState(false);
  const day = usePacificDay();
  const query = useQuery({
    queryKey: ["event-map", day, datePreset],
    queryFn: ({ signal }) => listWeekEvents({ ...resolveDatePreset(datePreset), signal }),
    staleTime: 1000 * 60
  });

  const matches = useMemo(() => {
    const base = filterOutPastItems(query.data?.items ?? []);
    return filterEventsForMap(base, { q, datePreset }).filter(
      ({ event, venue }) => inArea(venue, area) && (!free || eventIsFree(event))
    );
  }, [query.data?.items, q, datePreset, area, free]);

  const filteredItems = useMemo(
    () => matches.filter(({ venue }) => venue.lat != null && venue.lng != null),
    [matches]
  );
  const rows = useMemo(() => filteredItems.map((item) => toEventRowViewModel(item)), [filteredItems]);

  return (
    <PageChrome mobileNav={{ variant: "day", title: "MAP" }}>
      <div className={styles.page} data-testid="event-map-page">
        <header className={styles.header}>
          <SectionTitle size="md" as="h1" className={styles.title}>
            MAP
          </SectionTitle>
          <Text variant="body2" tone="label" className={styles.meta}>
            {rows.length} events on map
          </Text>
          <WeekendLink />
        </header>
        {query.isLoading ? <EventMapPageSkeleton /> : null}
        {query.error ? (
          <Text variant="body2" tone="label" className={styles.meta}>
            {query.error.message}
          </Text>
        ) : null}
        {query.data ? (
          <div className={styles.body}>
            <div className={styles.filterChips}>
              <select data-testid="event-map-page-area" aria-label="Area" value={area} onChange={(e) => setArea(e.target.value)}>
                <option value="">All areas</option>
                {areas.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <label className={styles.meta}>
                <input data-testid="event-map-page-input" type="checkbox" checked={free} onChange={(e) => setFree(e.target.checked)} /> Free
              </label>
            </div>
            <EventMapFilters
              q={q}
              datePreset={datePreset}
              omittedNoCoords={matches.length - filteredItems.length}
              pinCount={new Set(filteredItems.map((item) => item.venue.id)).size}
              onQueryChange={setQ}
              onDatePresetChange={setDatePreset}
            />
            <div className={styles.layout}>
              <aside className={styles.sidebar}>
                <div className={styles.sidebarList}>
                  {rows.map((row) => (
                    <SelectableEventRow
                      key={row.id}
                      event={row}
                      isSelected={selectedId === row.id}
                      onSelect={(id) => setSelectedId(id)}
                    />
                  ))}
                </div>
              </aside>
              <div className={styles.mapPane}>
                <EventMap items={filteredItems} selectedId={selectedId} />
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </PageChrome>
  );
}
