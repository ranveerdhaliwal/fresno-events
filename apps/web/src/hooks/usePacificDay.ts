import { useEffect, useState } from "react";
import { addDaysToIsoDate, pacificStartOfDay, pacificTodayIso } from "@fresno-events/shared";

export function usePacificDay() {
  const [day, setDay] = useState(() => pacificTodayIso());
  useEffect(() => {
    const refresh = () => setDay(pacificTodayIso());
    const tomorrow = pacificStartOfDay(addDaysToIsoDate(day, 1));
    const timer = setTimeout(refresh, Math.max(0, +tomorrow - Date.now() + 100));
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [day]);
  return day;
}
