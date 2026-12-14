import { Link } from "@tanstack/react-router";
import styles from "./Discovery.module.css";
export function WeekendLink() {
  return (
    <nav className={styles.links} aria-label="Explore events">
      <Link to="/this-weekend">This weekend →</Link>
    </nav>
  );
}
