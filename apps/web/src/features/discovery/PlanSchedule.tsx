import { ScheduleNotice } from "@/components/ScheduleNotice/ScheduleNotice";
import { useQuery } from "@tanstack/react-query";
import { addDaysToIsoDate, pacificStartOfDay } from "@fresno-events/shared";
import { usePacificDay } from "@/hooks/usePacificDay";
import { listWeekEvents } from "@/services/events.service";
import { useFollowing } from "./FollowVenue";
import { forPlan, groupPlanDates, type Plan } from "./plans";
import { Schedule } from "./WeekendPage";
import styles from "./Discovery.module.css";
export function PlanSchedule({ plan }: { plan: Plan }) {
  const today = usePacificDay();
  const { items: venues, error: followError } = useFollowing();
  const query = useQuery({
    queryKey: ["plans", today],
    queryFn: ({ signal }) =>
      listWeekEvents({
        from: pacificStartOfDay(today),
        until: pacificStartOfDay(addDaysToIsoDate(today, 7)),
        signal
      }),
    staleTime: 60000,
    refetchInterval: 300000
  });
  if (plan === "following" && followError)
    return <p data-testid="plan-follow-error" role="alert">{followError}</p>;
  if (plan === "following" && !venues.length)
    return <p data-testid="plan-no-venues">Open an event’s venue and choose Follow venue to see its upcoming events here.</p>;
  if (query.isLoading) return <p data-testid="plan-loading">Checking dates…</p>;
  const matches = forPlan(query.data?.items ?? [], plan, venues.map((v) => v.slug));
  const notice = (
    <ScheduleNotice noticeId="plan-error" retryId="plan-retry" onRetry={() => void query.refetch()}>
      {matches.length ? "Couldn’t refresh plans. Showing previous results." : "Couldn’t load plans."}
    </ScheduleNotice>
  );
  if (!query.data || (query.isError && !matches.length)) return notice;
  return (
    <section data-testid="plan-schedule" className={styles.list}>
      {query.isError && notice}
      <p>
        {plan === "tonight" ? "Starts at 5 PM or later today" : "Next seven days"} · {matches.length}{" "}
        {matches.length === 1 ? "event" : "events"}
        {plan === "budget" ? " · Listed prices before fees" : ""}
      </p>
      {matches.length ? (
        groupPlanDates(matches).map(
          ([first, ...more]) =>
            first && (
              <div key={first.event.id}>
                <Schedule items={[first]} />
                {more.length > 0 && (
                  <details>
                    <summary className={styles.moreDates}>
                      {more.length} more {more.length === 1 ? "time" : "times"} for {first.event.title}
                    </summary>
                    <Schedule items={more} />
                  </details>
                )}
              </div>
            )
        )
      ) : (
        <p>No matches yet. Choose All to see other upcoming events.</p>
      )}
    </section>
  );
}
