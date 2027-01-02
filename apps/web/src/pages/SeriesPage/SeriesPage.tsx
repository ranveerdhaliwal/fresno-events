import { ScheduleNotice } from "@/components/ScheduleNotice/ScheduleNotice";
import { useParams } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { SelectableEventRow } from "@/components/SelectableEventRow";
import { EventRowSkeleton } from "@/components/EventRowSkeleton";
import { PageChrome } from "@/components/PageChrome";
import { Skeleton } from "@/components/Skeleton";
import { Text } from "@/components/Text";
import { AdminEditLink } from "@/features/admin-mode/AdminEditLink";
import { toEventRowViewModel } from "@/lib/event-view-model";
import { listSeriesEvents } from "@/services/events.service";
import { eventsKeys } from "@/services/events.queryKeys";

import styles from "./SeriesPage.module.css";

export function SeriesPage() {
  const { seriesId = "" } = useParams({ strict: false });
  const decodedId = seriesId; // The router already decodes path parameters.
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: eventsKeys.series(decodedId),
    queryFn: ({ signal }) => listSeriesEvents(decodedId, signal),
    enabled: Boolean(decodedId)
  });

  const rows = (data?.items ?? []).map((item) => toEventRowViewModel(item));
  const isFair = /^series:bigfresnofair:\d{4}$/.test(decodedId);
  const title = isFair ? "Big Fresno Fair" : (data?.items[0]?.event.seriesName ?? rows[0]?.title ?? "Series");

  return (
    <PageChrome mobileNav={{ variant: "day", title: "SERIES" }}>
      <div data-testid="series-page" className={styles.wrap}>
        <Text variant="header1" tone="onPage" stroke="onDark" as="h1">
          {title}
        </Text>
        <Text variant="body2" tone="mutedOnPage" as="p" className={styles.sub}>
          {isFair
            ? "All upcoming events and performances at the Big Fresno Fair"
            : "All upcoming dates in this series"}
        </Text>
        {isError && (
          <ScheduleNotice noticeId="series-error" retryId="series-retry" onRetry={() => void refetch()}>
            {rows.length ? "Couldn’t refresh this series. Showing previous dates." : "Couldn’t load this series."}
          </ScheduleNotice>
        )}
        {isLoading ? (
          <div className={styles.list} data-testid="series-page-skeleton" aria-busy="true">
            <Skeleton height={32} width="70%" />
            <Skeleton height={14} width="45%" className={styles.sub} />
            {Array.from({ length: 4 }, (_, index) => (
              <EventRowSkeleton key={index} />
            ))}
          </div>
        ) : (
          <div className={styles.list}>
            {!isError && rows.length === 0 && <p data-testid="series-empty">No upcoming dates.</p>}
            {rows.map((row) => (
              <SelectableEventRow
                key={row.id}
                event={row}
                linkRows
                adminAction={<AdminEditLink eventId={row.id} />}
              />
            ))}
          </div>
        )}
      </div>
    </PageChrome>
  );
}
