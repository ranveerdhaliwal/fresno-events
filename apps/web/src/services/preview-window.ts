import { compareEventsByPriorityStart, type EventListResponse } from "@fresno-events/shared";

// Only split a saturated interval. Never silently drop the tail or loop
// indefinitely on a dense set of identical showtimes.
export async function readPreviewWindow(
  from: Date,
  until: Date,
  read: (from: Date, until: Date) => Promise<EventListResponse>,
  depth = 0
): Promise<EventListResponse> {
  const page = await read(from, until);
  if (page.items.length < 50 && !page.nextCursor) return page;
  const middle = new Date(Math.floor((+from + +until) / 2));
  if (depth >= 10 || +middle <= +from) throw Error("Too many overlapping events in this preview window.");
  const [first, last] = await Promise.all([
    readPreviewWindow(from, middle, read, depth + 1),
    readPreviewWindow(middle, until, read, depth + 1)
  ]);
  const unique = new Map([...first.items, ...last.items].map((item) => [item.event.id, item]));
  return {
    ...page,
    nextCursor: null,
    items: [...unique.values()].sort(
      (a, b) => compareEventsByPriorityStart(a, b) || a.event.id.localeCompare(b.event.id)
    )
  };
}
