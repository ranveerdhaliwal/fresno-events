import { resolvePacificDateWindow } from "./pacific-date-ranges.js";
import { selectEventPreview } from "./event-preview.js";
import type { EventListItem, EventSectionBucket } from "./api.types.js";

export function buildSection(
  source: EventListItem[],
  preset: "today" | "thisWeek" | "thisWeekend",
  now: Date
): EventSectionBucket {
  const window = resolvePacificDateWindow(preset, now);
  const items = source.filter(
    ({ event }) =>
      Date.parse(event.startTs) < +window.until &&
      (Date.parse(event.startTs) >= +window.from || Date.parse(event.endTs ?? "") > +window.from)
  );
  // Today: show the full day (past, live, and later). Other presets keep preview caps.
  const { preview, total, hidden } =
    preset === "today"
      ? { preview: items, total: items.length, hidden: 0 }
      : selectEventPreview(
          items.filter(({ event }) => {
            const end = event.endTs ? Date.parse(event.endTs) : Date.parse(event.startTs) + 7200000;
            return end > now.getTime() && event.status === "scheduled";
          })
        );
  return {
    preview,
    total,
    hidden,
    fromIso: window.fromIso,
    untilIso: window.untilIso
  };
}
