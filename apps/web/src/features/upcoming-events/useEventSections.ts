import { useQuery } from "@tanstack/react-query";

import { getEventSections } from "@/services/events.service";
import { eventsKeys } from "@/services/events.queryKeys";

import { usePacificDay } from "@/hooks/usePacificDay";
export function useEventSections() {
  const day = usePacificDay();
  return useQuery({
    queryKey: [...eventsKeys.sections(), day],
    queryFn: ({ signal }) => getEventSections(signal),
    staleTime: 1000 * 60 * 5
  });
}
