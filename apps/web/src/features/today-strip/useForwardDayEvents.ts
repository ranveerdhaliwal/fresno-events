import { useQuery } from "@tanstack/react-query";
import { addDaysToIsoDate, pacificStartOfDay } from "@fresno-events/shared";

import { usePacificDay } from "@/hooks/usePacificDay";
import { eventsKeys } from "@/services/events.queryKeys";
import { listWeekEvents } from "@/services/events.service";

const FORWARD_DAY_COUNT = 14;

/** Events from Pacific today through the next two weeks (for date-strip counts). */
export function useForwardDayEvents() {
  const todayIso = usePacificDay();
  const untilIso = addDaysToIsoDate(todayIso, FORWARD_DAY_COUNT);

  return useQuery({
    queryKey: eventsKeys.week(todayIso, untilIso),
    queryFn: ({ signal }) =>
      listWeekEvents({
        from: pacificStartOfDay(todayIso),
        until: pacificStartOfDay(untilIso),
        signal,
        limit: 200
      }),
    staleTime: 1000 * 60 * 5
  });
}
