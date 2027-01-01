import { Bookmark } from "lucide-react";
import { useSaved } from "./useSaved";
import type { Saved } from "./saved";
import styles from "./SaveButton.module.css";

export function SaveButton({
  event,
  overlay = false
}: {
  event: Omit<Saved, "startTs"> & { startTs?: string };
  overlay?: boolean;
}) {
  const { items, save, error } = useSaved();
  const { id, slug, title, startTs } = event;
  if (!startTs) return null;
  const saved = items.some((x) => x.id === id);
  const label = (saved ? "Remove from saved" : "Save") + " " + title;
  return (
    <div data-testid="save-button" className={overlay ? styles.overlay : styles.inline}>
      <button data-testid="save-button-save"
        type="button"
        title={label}
        aria-label={label}
        aria-pressed={saved}
        onClick={() =>
          save(saved ? items.filter((x) => x.id !== id) : [...items, { id, slug, title, startTs }])
        }
      >
        <Bookmark size={19} fill={saved ? "currentColor" : "none"} aria-hidden />
        {!overlay && (saved ? "Saved" : "Save")}
      </button>
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
