import { Search } from "lucide-react";
import { useEffect, useState } from "react";

import { TextInput } from "@/components/TextInput/TextInput";

import styles from "./AdminReviewWorkspace.module.css";

export interface AdminSearchInputProps {
  onDebouncedChange: (query: string) => void;
  debounceMs?: number;
  placeholder?: string;
  ariaLabel?: string;
}

/** Local input state so typing does not re-render the full review workspace. */
export function AdminSearchInput({
  onDebouncedChange,
  debounceMs = 250,
  placeholder = "Search all candidates by title, venue, or source…",
  ariaLabel = "Search all candidates"
}: AdminSearchInputProps) {
  const [value, setValue] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => onDebouncedChange(value), debounceMs);
    return () => window.clearTimeout(timer);
  }, [value, debounceMs, onDebouncedChange]);

  return (
    <div data-testid="admin-search-input" className={styles.searchRow}>
      <Search className={styles.searchIcon} size={16} aria-hidden />
      <TextInput
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={styles.searchInput}
      />
    </div>
  );
}
