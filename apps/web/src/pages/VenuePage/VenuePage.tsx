import { ScheduleNotice } from "@/components/ScheduleNotice/ScheduleNotice";
import { FollowVenue } from "@/features/discovery/FollowVenue";
import { useCatalog } from "@/features/discovery/useCatalog";
import { EventViews } from "@/features/discovery/Explore";
import {
  ordered,
  uniqueShows,
  venueAliases,
  venueArt,
} from "@/features/discovery/catalog";
import { Link, useParams } from "@tanstack/react-router";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { EventRowSkeleton } from "@/components/EventRowSkeleton";
import { PageChrome } from "@/components/PageChrome";
import { Skeleton } from "@/components/Skeleton";
import { Text } from "@/components/Text";
import { VenueMiniMap } from "@/components/VenueMiniMap";
import { formatVenueAddressLine } from "@/lib/venue-display.utils";
import { buildVenueSeo } from "@/lib/seo/page-seo";
import { useSeoHead } from "@/lib/seo/useSeoHead";
import { getVenueDetail } from "@/services/events.service";
import { eventsKeys } from "@/services/events.queryKeys";

import styles from "./VenuePage.module.css";

export function VenuePage() {
  const { slug = "" } = useParams({ strict: false });
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: [...eventsKeys.venue(slug), "full-schedule"],
    queryFn: async ({ signal }) => {
      const [main, ...others] = await Promise.all(
        [slug, ...venueAliases(slug).filter((s) => s !== slug)].map((s) =>
          getVenueDetail(s, signal).catch((error) => {
            if (s === slug || signal.aborted) throw error;
            return null;
          }),
        ),
      );
      if (!main) throw new Error("Venue not found");
      return {
        ...main,
        truncated: [main, ...others].some(v => v?.upcomingEvents.length === 50),
        partial: others.some(v => !v),
        upcomingEvents: uniqueShows(
          [main, ...others].flatMap((v) => v?.upcomingEvents ?? []),
        ),
      };
    },
    enabled: Boolean(slug),
  });

  const seo = useMemo(() => (data ? buildVenueSeo(data) : null), [data]);
  useSeoHead(seo);

  const truncated = data?.truncated ?? false;
  const year = useCatalog(365, truncated);
  const upcoming = ordered(
    uniqueShows([
      ...(data?.upcomingEvents ?? []),
      ...(truncated
        ? (year.data ?? []).filter((i) =>
            venueAliases(slug).includes(i.venue.slug),
          )
        : []),
    ]),
  );

  return (
    <PageChrome mobileNav={{ variant: "day", title: "VENUE" }}>
      <div data-testid="venue-page" className={styles.wrap}>
        {isLoading ? (
          <div data-testid="venue-page-skeleton" aria-busy="true">
            <Skeleton height={32} width="55%" />
            <Skeleton height={14} width="40%" className={styles.address} />
            <Skeleton height={200} width="100%" radius={0} />
            <Skeleton height={20} width={180} className={styles.sectionTitle} />
            <div className={styles.list}>
              {Array.from({ length: 4 }, (_, index) => (
                <EventRowSkeleton key={index} />
              ))}
            </div>
          </div>
        ) : null}
        {(isError || data?.partial) && (
          <ScheduleNotice noticeId="venue-error" retryId="venue-retry" onRetry={() => void refetch()}>
            {data ? "Some venue dates may be unavailable." : "Couldn’t load this venue."}
          </ScheduleNotice>
        )}
        {data ? (
          <>
            <div className={styles.masthead}>
              {venueArt(data.venue.name) && (
                <div className={styles.art} style={venueArt(data.venue.name)} />
              )}
              <div>
                <Text variant="header1" tone="onPage" stroke="onDark" as="h1">
                  {data.venue.name}
                </Text>
                <Text
                  variant="body2"
                  tone="mutedOnPage"
                  as="p"
                  className={styles.address}
                >
                  {formatVenueAddressLine(data.venue)}
                </Text>
                <Link to="/venues" className={styles.website}>
                  Browse venues →
                </Link>
              </div>
            </div>
            <details className={styles.details}>
              <summary>Venue map &amp; information</summary>
              {data.venue.description && <p>{data.venue.description}</p>}
              {data.venue.lat != null && data.venue.lng != null ? (
                <VenueMiniMap
                  lat={data.venue.lat}
                  lng={data.venue.lng}
                  category="community"
                />
              ) : null}
              {data.venue.website ? (
                <a
                  href={data.venue.website}
                  target="_blank"
                  rel="noreferrer"
                  className={styles.website}
                >
                  Website
                </a>
              ) : null}
              <FollowVenue venue={data.venue} />
            </details>
            <Text
              variant="header2"
              tone="onPage"
              stroke="onDark"
              as="h2"
              className={styles.sectionTitle}
            >
              Upcoming events
            </Text>
            {truncated && year.isLoading && (
              <p className={styles.details}>Checking later dates…</p>
            )}
            {truncated && year.isError && (
              <ScheduleNotice noticeId="venue-year-error" retryId="venue-year-retry" onRetry={() => void year.refetch()}>
                Later dates unavailable.
              </ScheduleNotice>
            )}
            {(upcoming.length > 0 || !(isError || data.partial || year.isError || year.isLoading)) && (
              <EventViews key={slug} items={upcoming} />
            )}
            <Link to="/" className={styles.back}>
              ← Back home
            </Link>
          </>
        ) : null}
      </div>
    </PageChrome>
  );
}
