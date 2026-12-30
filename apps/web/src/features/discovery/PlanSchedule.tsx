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
  const { items: venues } = useFollowing();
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
  if (plan === "following" && !venues.length)
    return <p>Open an event’s venue and choose Follow venue to see its upcoming events here.</p>;
  if (query.isLoading) return <p>Checking dates…</p>;
  if (!query.data || query.isError)
    return (
      <div role="alert" className={styles.controls}>
        Couldn’t load plans. <button onClick={() => void query.refetch()}>Retry</button>
      </div>
    );
  const matches = forPlan(
    query.data.items,
    plan,
    venues.map((v) => v.slug)
  );
  return (
    <section className={styles.list}>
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
