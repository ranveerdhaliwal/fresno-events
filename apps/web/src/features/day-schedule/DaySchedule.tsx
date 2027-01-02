import { ScheduleNotice } from "@/components/ScheduleNotice/ScheduleNotice";
import { useEffect, useMemo, useState } from "react";

import { SecHead } from "@/components/SecHead";
import { SelectableEventRow } from "@/components/SelectableEventRow";
import { Text } from "@/components/Text";
import { useBrowseEventSelect } from "@/hooks/useIsMobile";
import { bucketPeriod, type DayPeriod } from "@/lib/event-time";
import { toEventRowViewModel } from "@/lib/event-view-model";
import { UpcomingDetailPanel } from "@/features/upcoming-events/UpcomingDetailPanel";
import patternStyles from "@/styles/patterns.module.css";
import { DayScheduleSkeleton } from "./DayScheduleSkeleton";
import { useDayEvents } from "./useDayEvents";
import styles from "./DaySchedule.module.css";

const PERIODS: { id: Exclude<DayPeriod, "live">; title: string; script?: string }[] = [
  { id: "morning", title: "MORNING", script: "early" },
  { id: "afternoon", title: "AFTERNOON", script: "midday" },
  { id: "evening", title: "EVENING & NIGHT", script: "later" }
];

function schedulePeriod(startTs: string, endTs: string | undefined, now: Date): Exclude<DayPeriod, "live"> {
  const period = bucketPeriod(startTs, endTs, now);
  if (period === "live") {
    const hour = Number(
      new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        hour12: false,
        timeZone: "America/Los_Angeles"
      }).format(new Date(startTs))
    );
    if (hour < 12) return "morning";
    if (hour < 17) return "afternoon";
    return "evening";
  }
  return period;
}

export interface DayScheduleProps {
  isoDate: string;
  onNavigateEvent: (slug: string) => void;
}

export function DaySchedule({ isoDate, onNavigateEvent }: DayScheduleProps) {
  const { data, isLoading, isError, refetch } = useDayEvents(isoDate);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const handleSelect = useBrowseEventSelect({
    onSelectInSplit: setSelectedId,
    onOpenEvent: onNavigateEvent
  });

  const { rows, byPeriod } = useMemo(() => {
    const rows = (data?.items ?? []).map((item) => toEventRowViewModel(item, now));
    const byPeriod = new Map<Exclude<DayPeriod, "live">, typeof rows>();
    for (const period of PERIODS) byPeriod.set(period.id, []);
    data?.items.forEach(({ event }, index) => {
      const row = rows[index];
      if (row) byPeriod.get(schedulePeriod(event.startTs, event.endTs, now))?.push(row);
    });
    return { rows, byPeriod };
  }, [data, now]);

  const selected = rows.find((r) => r.id === selectedId) ?? rows[0] ?? null;

  if (isLoading) {
    return <DayScheduleSkeleton />;
  }

  const hasPrevious = rows.length > 0;
  const notice = isError ? (
    <ScheduleNotice noticeId="day-schedule-error" retryId="retry-schedule" onRetry={() => void refetch()}>
      {hasPrevious ? "Could not refresh the schedule. Showing previous results." : "Could not load the schedule."}
    </ScheduleNotice>
  ) : null;
  if (isError && !hasPrevious) return notice;

  return (
    <div className={patternStyles.browseSplit} data-testid="day-schedule">
      <div className={styles.listCol}>
        {notice}
        {PERIODS.map((period) => {
          const events = byPeriod.get(period.id) ?? [];
          return (
            <section data-testid={`day-period-${period.id}`} key={period.id} className={styles.section}>
              <SecHead
                title={period.title}
                {...(period.script ? { script: period.script } : {})}
                count={events.length}
              />
              {events.length === 0 ? (
                <Text variant="body2" tone="mutedOnPage" className={styles.empty}>
                  No events in this block yet.
                </Text>
              ) : (
                <div className={patternStyles.list}>
                  {events.map((row) => (
                    <SelectableEventRow
                      key={row.id}
                      event={row}
                      isSelected={selected?.id === row.id}
                      isLive={row.isLive}
                      onSelect={handleSelect}
                    />
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
      <div className={patternStyles.detailCol}>
        <UpcomingDetailPanel event={selected} />
      </div>
    </div>
  );
}
