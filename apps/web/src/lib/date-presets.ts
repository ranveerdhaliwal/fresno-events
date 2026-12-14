import {
  addDaysToIsoDate,
  resolvePacificDateWindow,
  pacificStartOfDay,
  pacificTodayIso
} from "@fresno-events/shared";

export type DatePreset = "tonight" | "tomorrow" | "weekend" | "week";

export interface DatePresetRange {
  from: Date;
  until: Date;
}

export function resolveDatePreset(preset: DatePreset, now = new Date()): DatePresetRange {
  const todayIso = pacificTodayIso(now);

  switch (preset) {
    case "tonight":
      return { from: now, until: pacificStartOfDay(addDaysToIsoDate(todayIso, 1)) };
    case "tomorrow": {
      const tomorrowIso = addDaysToIsoDate(todayIso, 1);
      return {
        from: pacificStartOfDay(tomorrowIso),
        until: pacificStartOfDay(addDaysToIsoDate(tomorrowIso, 1))
      };
    }
    case "weekend":
      return resolvePacificDateWindow("thisWeekend", now);
    case "week":
      return resolvePacificDateWindow("thisWeek", now);
  }
}
