import { ScheduleNotice } from "@/components/ScheduleNotice/ScheduleNotice";
import { useState } from "react";
import { Link, useParams } from "@tanstack/react-router";
import { ArrowRight, LayoutGrid, List, Search } from "lucide-react";
import { type EventListItem } from "@fresno-events/shared";
import { PageChrome } from "@/components/PageChrome";
import { SectionTitle } from "@/components/SectionTitle";
import { SelectableEventRow } from "@/components/SelectableEventRow";
import { AdminEditLink } from "@/features/admin-mode/AdminEditLink";
import {
  toEventRowViewModel,
  toFeatureCardViewModel,
} from "@/lib/event-view-model";
import { formatWeekdayMonthDay } from "@/lib/event-time";
import { useSeoHead } from "@/lib/seo/useSeoHead";
import { SaveButton } from "./SaveButton";
import { useCatalog } from "./useCatalog";
import {
  categories,
  horizon,
  inCategory,
  sceneStyle,
  venueAliases,
  uniqueShows,
  venueArt,
  gameArt,
} from "./catalog";
import styles from "./Explore.module.css";

const count = (n: number) => n + " event" + (n === 1 ? "" : "s");
const rooms = [
  /save mart center/i,
  /fresno fairgrounds/i,
  /saroyan/i,
  /selland arena/i,
  /tower theatre for/i,
  /strummer/i,
  /warnors/i,
  /chukchansi park/i,
  /fulton 55/i,
  /valdez hall/i,
];
function groups(items: EventListItem[]) {
  const map = new Map<string, EventListItem[]>();
  for (const item of items) {
    if (!item.venue.slug) continue;
    const slug = venueAliases(item.venue.slug)[0] ?? item.venue.slug;
    const group = map.get(slug) ?? [];
    group.push(item);
    map.set(slug, group);
  }
  return [...map.values()].flatMap((group) =>
    group[0]
      ? [
          {
            venue:
              group.find((x) => x.venue.slug === "selland-arena")?.venue ??
              group[0].venue,
            items: uniqueShows(group),
            first: group[0],
          },
        ]
      : [],
  );
}
function marquee(all: ReturnType<typeof groups>) {
  return rooms
    .flatMap((re) => all.filter((g) => re.test(g.venue.name)))
    .slice(0, 6);
}
function Venues({ entries }: { entries: ReturnType<typeof groups> }) {
  return (
    <div data-testid="venue-directory" className={styles.venues}>
      {entries.map(({ venue, items, first }) => {
        const art = venueArt(venue.name);
        const img = items.find(
          (i) => i.heroImage?.cdnUrl && !/team-logo/.test(i.heroImage.cdnUrl),
        )?.heroImage?.cdnUrl;
        return (
          <Link
            data-testid={`venue-card-${venue.slug}`}
            key={venue.id}
            to="/venue/$slug"
            params={{ slug: venue.slug }}
            className={styles.room}
          >
            <div
              className={art ? styles.venueArt : styles.backdrop}
              style={
                art ?? sceneStyle(categories[first.event.category]?.[1] ?? 13)
              }
            >
              {!art && img && (
                <img
                  key={img}
                  src={img}
                  loading="lazy"
                  alt=""
                  onError={(e) => (e.currentTarget.hidden = true)}
                />
              )}
            </div>
            <div className={styles.caption}>
              <span>
                {count(items.length)} <ArrowRight size={15} />
              </span>
              <strong>{venue.name}</strong>
              <small>
                {formatWeekdayMonthDay(first.event.startTs)} ·{" "}
                {first.event.title}
              </small>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

export function CategoryShelf() {
  const q = useCatalog();
  if (!q.data?.length) return null;
  const items = q.data;
  return (
    <section className={styles.section} data-testid="category-shelf" id="categories">
      <header className={styles.heading}>
        <SectionTitle size="md" script="browse" scriptJoin="tight">
          CATEGORIES
        </SectionTitle>
        <span>Next {horizon} days</span>
      </header>
      <div className={styles.categories}>
        {Object.entries(categories).map(([key, [name, idx]]) => {
          const total = items.filter((i) => inCategory(i, key)).length;
          if (!total) return null;
          return (
            <Link
              data-testid={`category-${key}`}
              key={key}
              to="/browse/$category"
              params={{ category: key }}
              className={styles.category}
            >
              <div className={styles.backdrop} style={sceneStyle(idx)} />
              <div className={styles.caption}>
                <strong>{name}</strong>
                <span>
                  {count(total)} <ArrowRight size={14} />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export function VenueShelf() {
  const q = useCatalog();
  if (!q.data?.length) return null;
  const all = groups(q.data);
  const top = marquee(all);
  return (
    <section className={styles.section} data-testid="venue-shelf" id="venues">
      <header className={styles.heading}>
        <SectionTitle size="md" script="local" scriptJoin="tight">
          VENUES
        </SectionTitle>
        <Link className={styles.link} to="/venues">
          Browse {all.length} venues <ArrowRight size={17} />
        </Link>
      </header>
      <p className={styles.note}>
        Next {horizon} days · Open a venue for its full calendar.
      </p>
      <Venues entries={top.length ? top : all.slice(0, 6)} />
    </section>
  );
}

export function EventViews({ items }: { items: EventListItem[] }) {
  const [list, setList] = useState(false);
  const [search, setSearch] = useState("");
  const filtered = items.filter(({ event, venue }) =>
    (event.title + " " + venue.name)
      .toLowerCase()
      .includes(search.toLowerCase().trim()),
  );
  const first = filtered[0],
    last = filtered.at(-1);
  return (
    <div data-testid="event-views" className={styles.results}>
      <div className={styles.heading}>
        <span aria-live="polite">
          {count(filtered.length)}
          {first && (
            <>
              {" "}
              · {formatWeekdayMonthDay(first.event.startTs)}
              {last &&
                last !== first &&
                " – " + formatWeekdayMonthDay(last.event.startTs)}
            </>
          )}
        </span>
        <div className={styles.actions}>
          {(items.length > 8 || search) && (
            <SearchBox
              text={search}
              setText={setSearch}
              label="Find an event"
            />
          )}
          <div
            className={styles.toggle}
            role="group"
            aria-label="Event display"
          >
            <button
              type="button"
              data-testid="event-view-tiles"
              aria-pressed={!list}
              onClick={() => setList(false)}
            >
              <LayoutGrid size={16} />
              Tiles
            </button>
            <button
              type="button"
              data-testid="event-view-list"
              aria-pressed={list}
              onClick={() => setList(true)}
            >
              <List size={17} />
              List
            </button>
          </div>
        </div>
      </div>
      {!filtered.length && (
        <p>
          {search
            ? "No matches. Try another title."
            : "No upcoming events listed."}
        </p>
      )}
      {list ? (
        <div className={styles.list}>
          {filtered.map((item) => (
            <SelectableEventRow
              key={item.event.id}
              event={toEventRowViewModel(item)}
              linkRows
              adminAction={<AdminEditLink eventId={item.event.id} />}
            />
          ))}
        </div>
      ) : (
        <div className={styles.tiles}>
          {filtered.map((item) => {
            const card = toFeatureCardViewModel(item);
            const game = gameArt(card.title);
            return (
              <article data-testid={`event-tile-${card.id}`} className={styles.tile} key={card.id}>
                <Link to="/event/$slug" params={{ slug: card.slug }}>
                  <div
                    className={styles.tileArt}
                    style={sceneStyle(
                      categories[item.event.category]?.[1] ?? 13,
                    )}
                  >
                    {game && <div className={styles.game} style={game} />}
                    {card.imageUrl &&
                      !/\/images\/logos\/site|team-logo/i.test(
                        card.imageUrl,
                      ) && (
                        <img
                          className={styles.poster}
                          loading="lazy"
                          alt=""
                          key={card.imageUrl}
                          src={card.imageUrl}
                          onError={(e) => (e.currentTarget.hidden = true)}
                        />
                      )}
                    <span>
                      {game && /save mart/i.test(card.venueName)
                        ? "Fresno State"
                        : card.categoryLabel}
                    </span>
                  </div>
                  <div className={styles.tileText}>
                    <b>
                      {card.dateLabel} · {card.timeLabel}
                    </b>
                    <strong>{card.title}</strong>
                    <span>{card.venueName}</span>
                    {card.priceLabel && <small>{card.priceLabel}</small>}
                  </div>
                </Link>
                <SaveButton overlay event={card} />
                <AdminEditLink eventId={card.id} />
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
function SearchBox({
  text,
  setText,
  label,
}: {
  text: string;
  setText: (s: string) => void;
  label: string;
}) {
  return (
    <label data-testid="explore-search" className={styles.search}>
      <Search size={17} />
      <input
        data-testid="explore-search-input"
        type="search"
        placeholder={label}
        aria-label={label}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
    </label>
  );
}
export function ExplorePage({ venues = false }: { venues?: boolean }) {
  const { category = "all" } = useParams({ strict: false });
  const [days, setDays] = useState<number>(horizon);
  const q = useCatalog(days);
  const [term, setTerm] = useState("");
  const entry = Object.hasOwn(categories, category)
    ? categories[category]
    : undefined;
  const name = venues ? "Venues" : (entry?.[0] ?? "Category not found");
  useSeoHead({
    title: name + " in Fresno | What Up Fresno",
    canonicalPath: venues ? "/venues" : "/browse/" + category,
    description: "Browse upcoming events across Fresno and the Central Valley.",
    noindex: !entry,
  });
  const items = q.data ?? [];
  const entries = groups(items)
    .filter((g) =>
      g.venue.name.toLowerCase().includes(term.trim().toLowerCase()),
    )
    .sort((a, b) => a.venue.name.localeCompare(b.venue.name));
  return (
    <PageChrome
      mobileNav={{ variant: "day", title: venues ? "VENUES" : "EVENTS" }}
    >
      <div data-testid="explore-page" className={styles.section}>
        <Link
          className={styles.link}
          to="/"
          hash={venues ? "venues" : "categories"}
        >
          ← {venues ? "Home" : "All categories"}
        </Link>
        <header className={styles.heading}>
          <SectionTitle as="h1" size="lg" script="explore" scriptJoin="tight">
            {name.toUpperCase()}
          </SectionTitle>
          <select
            data-testid="explore-range"
            className={styles.range}
            value={days}
            onChange={(e) => setDays(Number(e.currentTarget.value))}
            aria-label="Date range"
          >
            <option value={horizon}>Next {horizon} days</option>
            <option value={365}>Next 12 months</option>
          </select>
        </header>
        {q.isError && (
          <ScheduleNotice noticeId="explore-error" retryId="explore-retry" onRetry={() => void q.refetch()}>
            {items.length ? "Couldn’t refresh events. Showing previous results." : "Couldn’t load events."}
          </ScheduleNotice>
        )}
        {q.isLoading ? (
          <p data-testid="explore-loading">Loading calendar…</p>
        ) : q.isError && !items.length ? null : venues ? (
          <>
            <div className={styles.heading}>
              <SearchBox text={term} setText={setTerm} label="Find a venue" />
              <span aria-live="polite">{entries.length} venues</span>
            </div>
            <Venues entries={entries} />
            {!entries.length && <p>No matching venues.</p>}
          </>
        ) : entry ? (
          <EventViews
            key={category}
            items={items.filter((i) => inCategory(i, category))}
          />
        ) : null}
      </div>
    </PageChrome>
  );
}
