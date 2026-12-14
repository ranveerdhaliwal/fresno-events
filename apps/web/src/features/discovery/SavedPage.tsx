import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { canonicalUrl } from "@fresno-events/shared";
import { PageChrome } from "@/components/PageChrome";
import { useSeoHead } from "@/lib/seo/useSeoHead";
import { buildNoIndexSeo } from "@/lib/seo/page-seo";
import { formatPacificDateTimeLabel } from "@/lib/pacific-time";
import { checkSaved, draft, readSaved, storeSaved, type Saved } from "./saved";
import styles from "./Discovery.module.css";

function useSaved() {
  const [items, setItems] = useState(readSaved);
  const [error, setError] = useState("");
  useEffect(() => {
    const sync = () => setItems(readSaved());
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function save(next: Saved[]) {
    try {
      storeSaved(next);
      setItems(next);
      setError("");
    } catch (err) {
      setError((err as Error).message);
    }
  }
  return { items, save, error };
}

export function SaveActions({ event }: { event: Saved }) {
  const { items, save, error } = useSaved();
  const saved = items.some((e) => e.id === event.id);
  return (
    <>
      <div className={styles.controls}>
        <button
          aria-pressed={saved}
          onClick={() => save(saved ? items.filter((e) => e.id !== event.id) : [...items, event])}
        >
          {saved ? "Remove from saved" : "Save event"}
        </button>
        <Link to="/saved">Saved events</Link>
        <a href={draft(event)}>Report a change</a>
      </div>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
export function SavedPage() {
  const { items, save, error } = useSaved();
  const ids = items.map((x) => x.id);
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const query = useQuery({
    queryKey: ["saved", ids],
    queryFn: ({ signal }) => checkSaved(items, signal),
    enabled: ids.length > 0,
    staleTime: 0,
    refetchOnWindowFocus: true
  });
  const updates = query.data ?? [];
  const shareable = updates.filter((x) => x.status === "scheduled" && x.slug && selected.includes(x.id));
  async function share() {
    const text = [...new Set(shareable.map((x) => canonicalUrl("/event/" + x.slug)))].join("\n");
    if (!text) return;
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setMessage("Links copied");
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") setMessage(text);
    }
  }
  useSeoHead(buildNoIndexSeo("Saved events | What Up Fresno", "Your plans on this device.", "/saved"));
  return (
    <PageChrome mobileNav={{ variant: "day", title: "SAVED" }}>
      <main className={styles.page}>
        <header className={styles.banner}>
          <h1>Saved events</h1>
          <p>Stored in this browser. Only checked public links are included when you share.</p>
        </header>
        {!items.length && <p>Open an event and choose Save event to keep it here.</p>}
        {error && <p role="alert">{error}</p>}
        {query.isLoading && <p>Checking dates…</p>}
        {query.error && (
          <p>
            Showing saved details. Dates couldn’t be verified.{" "}
            <button onClick={() => query.refetch()}>Retry</button>
          </p>
        )}
        {items.map((item) => {
          const update = updates.find((x) => x.id === item.id);
          const moved = update?.startTs && Date.parse(update.startTs) !== Date.parse(item.startTs);
          const merged = update?.canonicalId && update.canonicalId !== item.id;
          return (
            <article key={item.id} className={styles.banner}>
              <h2>{update?.title ?? item.title}</h2>
              {moved && <strong>Date changed · Was {formatPacificDateTimeLabel(item.startTs)}</strong>}
              {merged && <p>Duplicate listing merged. The link now opens the main event.</p>}
              {update && update.status !== "scheduled" && (
                <strong>
                  {(
                    {
                      cancelled: "Cancelled",
                      inferred_cancelled: "Possible cancellation",
                      sold_out: "Sold out",
                      postponed: "Postponed"
                    } as Record<string, string>
                  )[update.status] ?? "No longer listed"}
                </strong>
              )}
              <p>{formatPacificDateTimeLabel(update?.startTs ?? item.startTs)}</p>
              {update?.status === "scheduled" && (
                <label>
                  <input
                    type="checkbox"
                    checked={selected.includes(item.id)}
                    onChange={(e) => {
                      setMessage("");
                      setSelected(
                        e.target.checked ? [...selected, item.id] : selected.filter((id) => id !== item.id)
                      );
                    }}
                  />{" "}
                  Include in shared plan
                </label>
              )}
              <div className={styles.controls}>
                {(!update || update.slug) && (
                  <Link to="/event/$slug" params={{ slug: update?.slug ?? item.slug }}>
                    View event
                  </Link>
                )}
                <button
                  onClick={() => {
                    setMessage("");
                    save(items.filter((x) => x.id !== item.id));
                  }}
                >
                  Remove
                </button>
              </div>
            </article>
          );
        })}
        <div className={styles.controls}>
          {shareable.length > 0 && !query.error && (
            <button onClick={share}>Share selected ({shareable.length})</button>
          )}
          <Link to="/this-weekend">Explore this weekend</Link>
          <a href={draft()}>Submit an event</a>
        </div>
        <output>{message}</output>
        <p>Submissions open an email draft for editorial review. Nothing is sent automatically.</p>
      </main>
    </PageChrome>
  );
}
