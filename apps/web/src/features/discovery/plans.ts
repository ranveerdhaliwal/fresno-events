import { admission, confirmedFree, pacificTodayIso, type EventListItem } from "@fresno-events/shared";
export const plans = {
  tonight: "Tonight",
  date: "Date night",
  family: "Family outings",
  budget: "Under $20",
  registration: "Free with registration",
  following: "Venues I follow"
};
export type Plan = keyof typeof plans;
export function validPlan(value: unknown): value is Plan {
  return typeof value === "string" && Object.hasOwn(plans, value);
}
const hour = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles",
  hourCycle: "h23",
  hour: "numeric"
});
export function forPlan(items: EventListItem[], plan: Plan, venues: string[], now = new Date()) {
  return items
    .filter(({ event: e, venue }) => {
      const start = new Date(e.startTs);
      if (e.status !== "scheduled" || !Number.isFinite(+start) || +start < +now) return false;
      const evening = Number(hour.format(start)) >= 17;
      switch (plan) {
        case "tonight":
          return evening && pacificTodayIso(start) === pacificTodayIso(now);
        case "date":
          return evening && ["music", "comedy", "theater", "art", "food_drink"].includes(e.category);
        case "family":
          return e.category === "family";
        case "registration":
          return admission(e) === "registration";
        case "budget":
          return (
            confirmedFree(e) ||
            (admission(e) !== "purchase" &&
              e.currency === "USD" &&
              e.priceMin != null &&
              e.priceMin > 0 &&
              e.priceMin < 20 &&
              (e.priceMax == null || (e.priceMax >= e.priceMin && e.priceMax < 20)))
          );
        case "following":
          return venues.includes(venue.slug);
      }
    })
    .sort((a, b) => Date.parse(a.event.startTs) - Date.parse(b.event.startTs));
}

// Group display only. A season can include unrelated shows at the same venue.
export function groupPlanDates(items: EventListItem[]) {
  const groups = new Map<string, EventListItem[]>();
  for (const item of items) {
    const { event, venue } = item;
    const key = JSON.stringify([
      venue.id,
      event.title.trim().toLowerCase(),
      event.seriesId || event.externalUrl || event.id
    ]);
    const dates = groups.get(key) ?? [];
    dates.push(item);
    groups.set(key, dates);
  }
  return [...groups.values()];
}
