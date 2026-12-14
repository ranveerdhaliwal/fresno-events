import { draft } from "./saved";
import { guideWindow } from "./guides";
import { Link } from "@tanstack/react-router";
import styles from "./Discovery.module.css";
export function WeekendLink() {
  return (
    <nav className={styles.links} aria-label="Explore events">
      <Link to="/this-weekend">This weekend →</Link>
      <Link to="/free">Free events</Link>
      {!guideWindow("lights").archive && <Link to="/guide/lights">Holiday lights</Link>}
      <Link to="/saved">Saved</Link>
      <a href={draft()}>Submit an event</a>
    </nav>
  );
}
