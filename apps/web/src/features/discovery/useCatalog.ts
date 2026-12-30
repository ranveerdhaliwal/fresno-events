import { useQuery } from "@tanstack/react-query";
import { addDaysToIsoDate, pacificStartOfDay } from "@fresno-events/shared";
import { usePacificDay } from "@/hooks/usePacificDay";
import { listWeekEvents } from "@/services/events.service";
import { horizon, ordered } from "./catalog";

export function useCatalog(days = horizon, enabled = true) {
  const today = usePacificDay();
  return useQuery({
    queryKey: ["public-catalog", today, days],
    enabled,
    queryFn: async ({ signal }) => {
      // Only read a full year on demand, or for legacy venue responses truncated at 50.
      const points = days === 365 ? [0, 90, 180, 270, 365] : [0, days];
      const result = await Promise.all(
        points.slice(1).map((end, i) =>
          listWeekEvents({
            from: pacificStartOfDay(addDaysToIsoDate(today, points[i] ?? 0)),
            until: pacificStartOfDay(addDaysToIsoDate(today, end)),
            signal,
          }),
        ),
      );
      return [
        ...new Map(
          result.flatMap((p) => p.items.map((x) => [x.event.id, x] as const)),
        ).values(),
      ];
    },
    select: (items) => ordered(items),
    staleTime: 300000,
    refetchInterval: days === 365 ? false : 300000,
  });
}
