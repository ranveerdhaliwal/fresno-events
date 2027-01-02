import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import type { Venue } from "@fresno-events/shared";
import styles from "./Discovery.module.css";
type Follow = Pick<Venue, "slug" | "name">;
const key = "whatupfresno.following.v1";
const loadError = "Could not read followed venues. Check browser storage and reload.";
function read(): Follow[] | null {
  try {
    const values = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(values) || values.length > 40 || !values.every(
      v => typeof v?.name === "string" && typeof v.slug === "string" && /^[a-z0-9-]+$/i.test(v.slug)
    )) return null;
    return values;
  } catch {
    return null;
  }
}
export function useFollowing() {
  const [stored, set] = useState(read);
  const [writeError, message] = useState("");
  const items = stored ?? [];
  const error = stored === null ? loadError : writeError;
  useEffect(() => {
    const sync = () => set(read());
    window.addEventListener("storage", sync);
    window.addEventListener("following-changed", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("following-changed", sync);
    };
  }, []);
  function toggle({ slug, name }: Follow) {
    const current = read();
    if (!current) return set(null);
    const next = current.some((v) => v.slug === slug)
      ? current.filter((v) => v.slug !== slug)
      : [...current, { name, slug }];
    if (next.length > 40) return message("Unfollow a venue before adding another.");
    try {
      localStorage.setItem(key, JSON.stringify(next));
      message("");
      window.dispatchEvent(new Event("following-changed"));
    } catch {
      message("This browser could not save your venues.");
    }
  }
  return { items, error, toggle };
}
export function FollowVenue({ venue }: { venue: Follow }) {
  const { items, error, toggle } = useFollowing();
  const active = items.some((x) => x.slug === venue.slug);
  return (
    <div data-testid="follow-venue" className={styles.controls}>
      <button data-testid="follow-venue-toggle" type="button" aria-pressed={active} onClick={() => toggle(venue)}>
        {active ? "Following venue" : "Follow venue"}
      </button>
      {active && <Link to="/saved">My venues</Link>}
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
export function FollowedVenues() {
  const { items, error, toggle } = useFollowing();
  return (
    <section data-testid="followed-venues">
      <h2>Venues I follow</h2>
      {error && !items.length ? null : items.length ? (
        <>
          <div className={styles.controls}>
            <Link to="/" search={{ plan: "following" }} hash="upcoming">
              See this week’s events
            </Link>
          </div>
          {items.map((v) => (
            <div key={v.slug} className={styles.controls}>
              <Link to="/venue/$slug" params={{ slug: v.slug }}>
                {v.name}
              </Link>
              <button data-testid={`unfollow-${v.slug}`} aria-label={"Unfollow " + v.name} onClick={() => toggle(v)}>
                Unfollow
              </button>
            </div>
          ))}
        </>
      ) : (
        <p>Open a venue from an event to follow it on this device.</p>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
