import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { pacificTodayIso } from "@fresno-events/shared";
import { PageChrome } from "@/components/PageChrome";
import { usePacificDay } from "@/hooks/usePacificDay";
import { useSeoHead } from "@/lib/seo/useSeoHead";
import { listWeekEvents } from "@/services/events.service";
import { formatPacificDateLong } from "@/lib/pacific-time";
import { guides, guideWindow, guideItems, type Guide } from "./guides";
import { Schedule } from "./WeekendPage";
import styles from "./Discovery.module.css";

export function GuidePage({ guide }: { guide: Guide }) {
  const day = usePacificDay();
  const [date, setDate] = useState("");
  const meta = guides[guide];
  const { from, until, archive } = guideWindow(guide, day);
  useSeoHead({ ...meta, noindex: archive });
  const query = useQuery({
    queryKey: ["guide", guide, day],
    queryFn: ({ signal }) => listWeekEvents({ from, until, signal,guide }),
    staleTime: 60000
  });
  const items = guideItems(guide, query.data?.items ?? []);
  const dates = [...new Set(items.map((i) => pacificTodayIso(new Date(i.event.startTs))))];
  const selected = dates.includes(date) ? date : "";
  return (
    <PageChrome mobileNav={{ variant: "day", title: "GUIDE" }}>
      <main data-testid="guide-page" className={styles.page}>
        <header className={styles.banner}>
          <span>
            {archive
              ? "Archive · 2026 season"
              : guide === "lights"
                ? "2026 season"
                : "Week of " + formatPacificDateLong(day)}
          </span>
          <h1>{meta.title}</h1>
          <p>{meta.description}</p>
        </header>
        {guide === "lights" && (
          <>
            <h2>Before you go</h2>
            <p>
              Check{" "}
              <a href="https://www.christmastreelane.com/?page_id=2539">Christmas Tree Lane’s traffic plan</a>{" "}
              before deciding to walk or drive. Walking access can vary by night.
            </p>
            <p>
              For the zoo, check <a href="https://fcz.org/zoolights/">ZooLights tickets and entry times</a>{" "}
              for your chosen night. A date on this list doesn’t guarantee availability.
            </p>
            <small>Reviewed by What Up Fresno · December 14, 2026</small>
          </>
        )}
        {query.isLoading ? (
          <p>Loading dates…</p>
        ) : query.error ? (
          <p>
            Schedule unavailable. <button data-testid="guide-page-retry" onClick={() => query.refetch()}>Retry</button>
          </p>
        ) : !items.length ? (
          <p>No confirmed dates in this window.</p>
        ) : (
          <>
            <div className={styles.controls}>
              <select data-testid="guide-page-choose-a-date" aria-label="Choose a date" value={selected} onChange={(e) => setDate(e.target.value)}>
                <option value="">All dates</option>
                {dates.map((d) => (
                  <option key={d} value={d}>
                    {formatPacificDateLong(d)}
                  </option>
                ))}
              </select>
            </div>
            {dates
              .filter((d) => !selected || selected === d)
              .map((d) => (
                <section key={d}>
                  <h2>{formatPacificDateLong(d)}</h2>
                  <Schedule items={items.filter((i) => pacificTodayIso(new Date(i.event.startTs)) === d)} />
                </section>
              ))}
          </>
        )}
      </main>
    </PageChrome>
  );
}
