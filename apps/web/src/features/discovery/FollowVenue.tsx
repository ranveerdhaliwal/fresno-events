import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import type { Venue } from "@fresno-events/shared";
import styles from "./Discovery.module.css";
type Follow = Pick<Venue, "slug" | "name">;
const key = "whatupfresno.following.v1";
function read(): Follow[] {
  try {
    const values = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(values)
      ? values
          .filter(
            (v) => typeof v?.name === "string" && typeof v.slug === "string" && /^[a-z0-9-]+$/i.test(v.slug)
          )
          .slice(0, 40)
      : [];
  } catch {
    return [];
  }
}
export function useFollowing() {
  const [items, set] = useState(read);
  const [error, message] = useState("");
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
    <div className={styles.controls}>
      <button type="button" aria-pressed={active} onClick={() => toggle(venue)}>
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
    <section>
      <h2>Venues I follow</h2>
      {items.length ? (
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
              <button aria-label={"Unfollow " + v.name} onClick={() => toggle(v)}>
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
