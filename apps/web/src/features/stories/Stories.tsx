import { Link, useParams } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { PageChrome } from "@/components/PageChrome";
import { SectionTitle } from "@/components/SectionTitle";
import { usePacificDay } from "@/hooks/usePacificDay";
import { useSeoHead } from "@/lib/seo/useSeoHead";
import { hasStories, stories } from "./edition";
import { type Story } from "./issues";
import s from "./Stories.module.css";

function dateLabel(day: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(day));
}
function Art({ story }: { story: Story }) {
  return (
    <div
      aria-hidden
      data-testid="story-art"
      className={s.art}
      style={{
        backgroundPosition:
          (story.art % 2) * 100 + "% " + Math.floor(story.art / 2) * 100 + "%",
      }}
    />
  );
}
function Teaser({ story }: { story: Story }) {
  return (
    <Link
      data-testid={`story-teaser-${story.slug}`}
      className={s.card}
      to="/around-town/$storySlug"
      params={{ storySlug: story.slug }}
    >
      <div className={s.visual}>
        <Art story={story} />
      </div>
      <div className={s.copy}>
        <span className={s.tag}>{story.section}</span>
        <h3>{story.title}</h3>
        <p>{story.intro}</p>
        <small>
          {dateLabel(story.date)} <ArrowRight size={17} />
        </small>
      </div>
    </Link>
  );
}

export function AroundTown({ archive = false }: { archive?: boolean }) {
  const today = usePacificDay();
  const items = stories.filter(
    (story) => archive || (story.date <= today && today <= story.through),
  );
  if (!items.length) return null;
  return (
    <section className={s.section} data-testid="around-town" id="around-town">
      <header>
        <SectionTitle
          as={archive ? "h1" : "h2"}
          script="around"
          size="md"
          scriptJoin="tight"
        >
          TOWN
        </SectionTitle>
        {archive ? (
          <Link to="/">← Events</Link>
        ) : (
          <Link to="/around-town">
            All stories <ArrowRight size={17} />
          </Link>
        )}
      </header>
      <div className={archive ? s.archive : s.feature}>
        {items.slice(0, archive ? items.length : 3).map((story) => (
          <Teaser key={story.slug} story={story} />
        ))}
      </div>
    </section>
  );
}

export function StoriesPage() {
  const { storySlug } = useParams({ strict: false });
  const story = stories.find((x) => x.slug === storySlug);
  const today = usePacificDay();
  useSeoHead({
    title: (story?.title ?? "Around Town") + " | What Up Fresno",
    description: story?.intro ?? "Fresno people, places and local stories.",
    canonicalPath: "/around-town" + (story ? "/" + story.slug : ""),
    noindex: import.meta.env.DEV || !hasStories || Boolean(storySlug && !story),
  });
  return (
    <PageChrome mobileNav={{ variant: "day", title: "AROUND TOWN" }}>
      {!hasStories || (storySlug && !story) ? (
        <div data-testid="story-unavailable" className={s.section}>
          Story unavailable. <Link to="/">Back to events</Link>
        </div>
      ) : !story ? (
        <AroundTown archive />
      ) : (
        <article data-testid="story-article" className={s.story}>
          <Link to="/around-town">← Around Town</Link>
          <div className={s.paper}>
            <div className={s.body}>
              <span className={s.tag}>{story.section}</span>
              <h1>{story.title}</h1>
              <p className={s.intro}>{story.intro}</p>
              <small>What Up Fresno · Checked {dateLabel(story.date)}</small>
              {today > story.through && (
                <p>
                  <b>From the archive. Some dates have passed.</b>
                </p>
              )}
            </div>
            <Art story={story} />
            <div className={s.body}>
              {story.paragraphs.map(([title, body]) => (
                <section key={title}>
                  <h2>{title}</h2>
                  <p>{body}</p>
                </section>
              ))}
              {story.events && (
                <aside>
                  <h2>On the calendar</h2>
                  {story.events.map(([name, slug]) => (
                    <Link key={slug} to="/event/$slug" params={{ slug }}>
                      {name} →
                    </Link>
                  ))}
                </aside>
              )}
              <aside>
                <h2>Sources &amp; details</h2>
                {story.sources.map(([label, url]) => (
                  <a href={url} key={url} target="_blank" rel="noreferrer">
                    {label} ↗
                  </a>
                ))}
              </aside>
              <small>AI-generated editorial illustration</small>
            </div>
          </div>
          <Link to="/around-town">More local stories →</Link>
        </article>
      )}
    </PageChrome>
  );
}
