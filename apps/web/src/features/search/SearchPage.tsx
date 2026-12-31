import {WeekendLink} from "@/features/discovery/WeekendLink";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { FilterChip } from "@/components/FilterChip";
import { PageChrome } from "@/components/PageChrome";
import { SectionTitle } from "@/components/SectionTitle";
import { Text } from "@/components/Text";
import { EventBrowseSplit } from "@/features/event-browse/EventBrowseSplit";
import {
  filterOutBeforePacificToday,
  filterOutPastItems
} from "@/features/event-browse/active-ended-events.utils";
import { useBrowseEventSelect } from "@/hooks/useIsMobile";
import { SearchPageSkeleton } from "./SearchPageSkeleton";
import { toEventRowViewModel } from "@/lib/event-view-model";

import { buildSearchSeo } from "@/lib/seo/page-seo";
import { useSeoHead } from "@/lib/seo/useSeoHead";
import { usePacificDay } from "@/hooks/usePacificDay";
import { resolvePacificDateWindow } from "@fresno-events/shared";
import { listWeekEvents } from "@/services/events.service";
import { searchAll } from "@/services/search.service";

import styles from "./SearchPage.module.css";

const FILTERS = ["All", "Today", "This weekend"] as const;
type SearchFilter = (typeof FILTERS)[number];

export function SearchPage() {
  const navigate = useNavigate();
  const { q: urlQuery } = useSearch({ from: "/search" });
  const [draft, setDraft] = useState(urlQuery);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<SearchFilter>("All");
  const handleSelect = useBrowseEventSelect({
    onSelectInSplit: setSelectedId,
    onOpenEvent: (slug) => {
      void navigate({ to: "/event/$slug", params: { slug } });
    }
  });

  useSeoHead(useMemo(() => buildSearchSeo(urlQuery), [urlQuery]));

  useEffect(() => {
    setDraft(urlQuery);
  }, [urlQuery]);

  const trimmed = urlQuery.trim();
  const isSearching = trimmed.length >= 2;

  const searchQuery = useQuery({
    queryKey: ["search", trimmed],
    queryFn: ({ signal }) => searchAll(trimmed, { signal, limit: 25 }),
    enabled: isSearching,
    staleTime: 1000 * 30
  });

  const day = usePacificDay();
  const globalSearch = isSearching && filter === "All";
  const preset = filter === "Today" ? "today" : filter === "This weekend" ? "thisWeekend" : "thisWeek";
  const browseQuery = useQuery({
    queryKey: ["events", day, preset],
    queryFn: ({ signal }) => listWeekEvents({ ...resolvePacificDateWindow(preset), signal }),
    enabled: !globalSearch,
    staleTime: 60000
  });
  const filteredItems = useMemo(() => {
    const source = globalSearch ? searchQuery.data?.events : browseQuery.data?.items;
    const active = filterOutPastItems(globalSearch ? filterOutBeforePacificToday(source ?? []) : source ?? []);
    if (globalSearch) return active;
    return active
      .filter(
        ({ event, venue }) =>
          !isSearching ||
          [event.title, venue.name, event.descriptionText, ...event.tags].some((s) =>
            s?.toLowerCase().includes(trimmed.toLowerCase())
          )
      )
      .sort(
        (a, b) =>
          Date.parse(a.event.startTs) - Date.parse(b.event.startTs) || a.event.id.localeCompare(b.event.id)
      );
  }, [globalSearch, browseQuery.data, searchQuery.data, isSearching, trimmed]);

  const rows = useMemo(() => filteredItems.map((item) => toEventRowViewModel(item)), [filteredItems]);
  const selected = rows.find((row) => row.id === selectedId) ?? rows[0] ?? null;
  const isLoading = globalSearch ? searchQuery.isLoading : browseQuery.isLoading;
  const error = globalSearch ? searchQuery.error : browseQuery.error;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void navigate({ to: "/search", search: { q: draft.trim() } });
  };

  return (
    <PageChrome mobileNav={{ variant: "day", title: "SEARCH" }}>
      <main data-testid="search-page" className={styles.page}>
        <SectionTitle script="search" size="lg" scriptJoin="tight" className={styles.title ?? ""}>
          EVENTS
        </SectionTitle>
        <WeekendLink/>
        <form onSubmit={handleSubmit}>
          <input data-testid="search-page-search-query"
            className={styles.input}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Search events, venues, artists…"
            aria-label="Search query"
          />
        </form>

        <div className={styles.chips}>
          {FILTERS.map((chip) => (
            <FilterChip key={chip} active={filter === chip} onClick={() => setFilter(chip)}>
              {chip}
            </FilterChip>
          ))}
        </div>

        {isLoading ? <SearchPageSkeleton /> : null}
        {error ? (
          <Text variant="body2" tone="accent" className={styles.error}>
            {error.message}
          </Text>
        ) : null}

        {!isLoading && !error ? (
          <EventBrowseSplit
            rows={rows}
            selected={selected}
            onSelect={handleSelect}
            listHeader={
              <Text variant="header2" tone="onPage" stroke="onDark" as="h2" className={styles.listHeading}>
                {isSearching
                  ? `Results (${rows.length})`
                  : `${filter === "All" ? "Next 7 days" : filter} (${rows.length})`}
              </Text>
            }
            empty={
              <Text variant="body2" tone="onPage" className={styles.hint}>
                {isSearching ? "No events matched your search." : "No events this week yet."}
              </Text>
            }
            listFooter={
              isSearching && searchQuery.data && searchQuery.data.venues.length > 0 ? (
                <section className={styles.section}>
                  <h2>Venues ({searchQuery.data.venues.length})</h2>
                  <ul className={styles.venueList}>
                    {searchQuery.data.venues.map((venue) => (
                      <li key={venue.id}>
                        <a href={`/venue/${venue.slug}`} className={styles.venueLink}>
                          {venue.name} · {venue.city}
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null
            }
          />
        ) : null}
      </main>
    </PageChrome>
  );
}
