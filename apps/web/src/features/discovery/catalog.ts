import {
  addDaysToIsoDate,
  confirmedFree,
  pacificTodayIso,
  type EventListItem,
} from "@fresno-events/shared";

export const horizon = 42;
export const categories: Record<string, [string, number]> = {
  music: ["Live music", 0],
  art: ["Arts", 1],
  festival: ["Festivals", 2],
  food_drink: ["Food & drink", 3],
  sports: ["Sports", 4],
  nightlife: ["Nightlife", 5],
  family: ["Family", 6],
  comedy: ["Comedy", 7],
  theater: ["Theater", 8],
  education: ["Learning", 9],
  outdoor: ["Outdoors", 10],
  markets: ["Markets", 11],
  wellness: ["Wellness", 12],
  community: ["Community", 13],
  seasonal: ["Seasonal", 14],
  free: ["Free events", 15],
  all: ["All events", 13],
};

export function inCategory({ event: e }: EventListItem, key: string) {
  switch (key) {
    case "all":
      return true;
    case "free":
      return confirmedFree(e);
    case "markets":
      return /\b(?:market|swap meet|bazaar)s?\b/i.test(e.title);
    case "seasonal":
      return holidayWeight(e.title, pacificTodayIso(new Date(e.startTs))) > 0;
    default:
      return e.category === key;
  }
}

// Pacific date of the occurrence matters. A November "New Year's" promo or a
// band's name containing "Christmas" in May doesn't get a holiday boost.
export function holidayWeight(title: string, day: string) {
  const md = day.slice(5);
  if (md >= "12-26" || md <= "01-03") {
    if (
      /\b(?:nye|new year.s? eve|new years eve|countdown|midnight in paris)\b/i.test(
        title,
      )
    )
      return md === "12-31" ? 64 : 19;
    if (/\b(?:new year|new years|resolution 20\d\d)\b/i.test(title)) return 28;
  }
  if (
    md >= "11-15" &&
    md <= "12-25" &&
    /christmas|holiday|winter village|santa\b|zoolights|nutcracker|hanukkah/i.test(
      title,
    )
  )
    return 31;
  if (
    md >= "10-01" &&
    md <= "11-02" &&
    /halloween|haunt|trunk.or.treat|día de (los )?muertos|big fresno fair/i.test(
      title,
    )
  )
    return 30;
  if (
    md >= "06-28" &&
    md <= "07-05" &&
    /fireworks|independence day|fourth of july|july 4/i.test(title)
  )
    return 32;
  if (md >= "02-07" && md <= "02-16" && /valentine/i.test(title)) return 26;
  if (md >= "03-10" && md <= "03-18" && /st\.? patrick/i.test(title)) return 24;
  if (
    md >= "05-01" &&
    md <= "05-12" &&
    /cinco de mayo|mother.s day/i.test(title)
  )
    return 26;
  return 0;
}
export function ordered(items: EventListItem[], now = new Date()) {
  return items
    .filter(
      ({ event: e }) =>
        Date.parse(e.startTs) > +now &&
        (e.status === "scheduled" || e.status === "sold_out"),
    )
    .sort(
      (a, b) =>
        Date.parse(a.event.startTs) - Date.parse(b.event.startTs) ||
        a.event.id.localeCompare(b.event.id),
    );
}
export function score({ event: e, venue }: EventListItem, today: string) {
  const day = pacificTodayIso(new Date(e.startTs));
  const days = (Date.parse(day) - Date.parse(today)) / 86400000;
  const holiday =
    /^new years? (eve|day)$/i.test(e.title.trim()) && !e.descriptionText
      ? 0
      : holidayWeight(e.title, day);
  const gala =
    days <= 14 &&
    day.endsWith("12-31") &&
    /falcons|countdown|celebration|comedy show|concert/i.test(e.title);
  const generic =
    /\b(trivia|karaoke|stitchers|meditation|storytime|yoga|weekly|every (sun|mon|tues|wednes|thurs|fri|satur)day|computer basics)\b/i.test(
      e.title,
    );
  const marquee =
    /save mart center|selland arena|saroyan|warnors|fairgrounds|chukchansi park|valdez hall|tower theatre/i.test(
      venue.name,
    );
  return (
    (6 - (e.priority ?? 4)) * 7 +
    (days <= 7 ? 12 : days <= 14 ? 5 : 0) +
    (days <= 14 ? holiday : 0) +
    (gala ? 21 : 0) +
    (marquee ? 8 : 0) +
    (e.category === "festival" ? 6 : 0) -
    (generic ? 26 : 0) -
    (e.status === "sold_out" ? 36 : 0)
  );
}

export function picks(items: EventListItem[], now: Date, month = false) {
  const today = pacificTodayIso(now),
    last = addDaysToIsoDate(today, 14);
  const seen = new Set<string>();
  return ordered(items, now)
    .filter(({ event: e, venue }) => {
      const day = pacificTodayIso(new Date(e.startTs));
      if (month ? day.slice(0, 7) !== today.slice(0, 7) : day > last)
        return false;
      const key =
        venue.id + "|" + e.title.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((item) => ({ item, value: score(item, today) }))
    .filter((entry) => !month || entry.value >= 24)
    .sort((a, b) => b.value - a.value)
    .map((x) => x.item);
}

export function sceneStyle(index: number) {
  return {
    backgroundImage: 'url("/brand/fresno-scenes.webp")',
    backgroundSize: "400% 400%",
    backgroundPosition:
      ((index % 4) * 100) / 3 + "% " + (Math.floor(index / 4) * 100) / 3 + "%",
  };
}

const selland = ["selland-arena", "selland-arena-at-fresno-convention-center"];
export function venueAliases(slug: string) {
  return selland.includes(slug) ? selland : [slug];
}
export function uniqueShows(shows: EventListItem[]) {
  const seen = new Set<string>();
  return shows.filter(({ event: e }) => {
    const k = Date.parse(e.startTs) + "|" + e.title.trim().toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
export function venueArt(name: string) {
  const i = [
    /save mart center/i,
    /fresno fairgrounds/i,
    /saroyan|warnors/i,
    /selland arena/i,
    /tower theatre/i,
    /strummer|fulton 55/i,
  ].findIndex((re) => re.test(name));
  if (i < 0) return;
  return {
    backgroundImage: 'url("/brand/fresno-venues.webp")',
    backgroundSize: "300% 200%",
    backgroundPosition: (i % 3) * 50 + "% " + Math.floor(i / 3) * 100 + "%",
  };
}

export function gameArt(title: string) {
  if (!/basketball/i.test(title)) return;
  const variation =
    Array.from(title).reduce((n, c) => n + c.charCodeAt(0), 0) % 2;
  return {
    backgroundImage: 'url("/brand/fresno-games.webp")',
    backgroundSize: "200% 300%",
    backgroundPosition:
      (/women/i.test(title) ? 100 : 0) + "% " + variation * 50 + "%",
  };
}
