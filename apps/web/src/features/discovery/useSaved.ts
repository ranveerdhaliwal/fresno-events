import { useState, useEffect } from "react";
import { readSaved, storeSaved, type Saved } from "./saved";

export function useSaved() {
  const [items, setItems] = useState(readSaved);
  const [error, setError] = useState("");
  useEffect(() => {
    const sync = () => setItems(readSaved());
    window.addEventListener("storage", sync);
    window.addEventListener("saved-changed", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("saved-changed", sync);
    };
  }, []);
  function save(next: Saved[]) {
    try {
      storeSaved(next);
      window.dispatchEvent(new Event("saved-changed"));
      setError("");
    } catch (err) {
      setError((err as Error).message);
    }
  }
  return { items, save, error };
}
