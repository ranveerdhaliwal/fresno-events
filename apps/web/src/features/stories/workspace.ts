import { channels, fromStory, type Pitch } from "./desk";
import { issue } from "./issues";

const key = "wuf-story-desk-v1";
const recoveryKey = key + "-recovery";

export type Workspace = {
  rows: Pitch[];
  active: number;
  base: string | null;
};
export type Pending = Workspace & { problem: "conflict" | "unavailable" };

// Last resort for internal route changes if both browser stores refuse writes.
let memory: Pending | undefined;

function warnBeforeUnload(event: BeforeUnloadEvent) {
  event.preventDefault();
  event.returnValue = true;
}

// A failed draft outlives the editor route. Only a confirmed save or discard
// may release the warning, including when the draft came from session storage.
export function retainDraft(draft: Pending) {
  if (!memory) window.addEventListener("beforeunload", warnBeforeUnload);
  memory = draft;
}

function pitches(value: unknown): value is Pitch[] {
  if (!Array.isArray(value) || !value.length) return false;
  const seen = new Set<string>();
  return value.every((row) => {
    if (!row || typeof row.id !== "string" || !row.id || seen.has(row.id))
      return false;
    seen.add(row.id);
    return (
      [
        row.title,
        row.hook,
        row.body,
        row.source,
        row.shots,
        row.date,
        row.credit,
      ].every((s) => typeof s === "string") &&
      ["own", "licensed", "text", "unverified"].includes(row.rights) &&
      typeof row.checked === "boolean" &&
      typeof row.approved === "boolean" &&
      !!row.edits &&
      typeof row.edits === "object" &&
      !Array.isArray(row.edits) &&
      Object.entries(row.edits).every(
        ([k, v]) => channels.some((c) => c === k) && typeof v === "string",
      )
    );
  });
}

function clearRecovery() {
  if (memory) window.removeEventListener("beforeunload", warnBeforeUnload);
  memory = undefined;
  try {
    sessionStorage.removeItem(recoveryKey);
  } catch {
    /* Storage may be disabled. */
  }
}

export function loadWorkspace(discard = false): Workspace | Pending | null {
  try {
    if (!discard) {
      if (memory) return memory;
      let raw: string | null = null;
      try {
        raw = sessionStorage.getItem(recoveryKey);
      } catch {
        /* Local storage can still work. */
      }
      if (raw !== null) {
        const draft = JSON.parse(raw);
        if (
          !pitches(draft?.rows) ||
          !Number.isInteger(draft.active) ||
          !draft.rows[draft.active] ||
          !(typeof draft.base === "string" || draft.base === null)
        )
          return null;
        return {
          ...draft,
          problem: draft.problem === "conflict" ? "conflict" : "unavailable",
        };
      }
    }
    const base = localStorage.getItem(key);
    const rows = base === null ? issue.map(fromStory) : JSON.parse(base);
    if (!pitches(rows)) return null;
    if (discard) clearRecovery();
    return { rows, active: 0, base };
  } catch {
    return null;
  }
}

export function saveWorkspace({
  rows,
  active,
  base,
}: Workspace): Workspace | Pending {
  let problem: Pending["problem"] = "unavailable";
  try {
    if (localStorage.getItem(key) === base) {
      const saved = JSON.stringify(rows);
      localStorage.setItem(key, saved);
      clearRecovery();
      return { rows, active, base: saved };
    }
    problem = "conflict";
  } catch {
    /* Keep the original revision so a retry cannot replace a newer copy. */
  }
  const draft = { rows, active, base, problem };
  retainDraft(draft);
  try {
    sessionStorage.setItem(recoveryKey, JSON.stringify(draft));
  } catch {
    /* Retain in memory. */
  }
  return draft;
}
