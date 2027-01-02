import { useState, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { usePacificDay } from "@/hooks/usePacificDay";
import { issue } from "./issues";
import { channels, drafts, ready, type Pitch } from "./desk";
import directory from "../../../../../docs/research/2026-12-26-around-town/sources.csv?raw";
import s from "./StoryDesk.module.css";
import { loadWorkspace, retainDraft, saveWorkspace } from "./workspace";
const sources = directory
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((row) =>
    row
      .split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/)
      .map((v) => v.replace(/^"|"$/g, "")),
  );
export default function StoryDesk() {
  const today = usePacificDay();
  const [workspace, setWorkspace] = useState(() => loadWorkspace());
  const [channel, setChannel] =
    useState<(typeof channels)[number]>("Instagram");
  const [status, setStatus] = useState("");
  const [filter, setFilter] = useState("");
  const pending = workspace && "problem" in workspace ? workspace.problem : null;
  useEffect(() => {
    // Restore protection when opening a draft recovered from a prior reload.
    if (workspace && "problem" in workspace) retainDraft(workspace);
  }, [workspace]);

  if (!workspace) return (
    <main className={s.desk} data-testid="story-desk-load-error">
      <p role="alert">Could not read saved pitches. Your stored drafts have been left untouched.</p>
      <button type="button" data-testid="story-desk-reload" onClick={()=>setWorkspace(loadWorkspace())}>Retry</button>
    </main>
  );
  const {rows,active,base}=workspace;
  const p = rows[active]!;
  const text = drafts(p)[channel];
  function save(next: Pitch[], selected = active) {
    const result = saveWorkspace({rows:next,active:selected,base});
    setWorkspace(result);
    setStatus("problem" in result ? "" : "Saved in this browser");
  }
  function discard() {
    const latest=loadWorkspace(true);
    if(latest){
      setWorkspace(latest);
      setStatus("Restored saved pitches.");
    } else setStatus("Could not read saved pitches. Your draft is still open.");
  }
  function change(patch: Partial<Pitch>) {
    save(
      rows.map((row, i) =>
        i === active
          ? { ...row, ...patch, approved: patch.approved ?? false }
          : row,
      ),
    );
  }
  function add() {
    const next: Pitch = {
      id: crypto.randomUUID(),
      title: "",
      body: "",
      hook: "",
      shots: "",
      source: "",
      date: today,
      rights: "unverified",
      credit: "",
      checked: false,
      approved: false,
      edits: {},
    };
    save([next, ...rows], 0);
  }
  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            rows.map((row) => ({
              ...row,
              approved: ready(row, today) && row.approved,
              posts: drafts(row),
            })),
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    link.download = "fresno-story-drafts-" + today + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <main data-testid="story-desk" className={s.desk}>
      <header>
        <h1>Story desk</h1>
        <button disabled={!!pending} data-testid="story-desk-new" onClick={add}>+ New pitch</button>
        <button data-testid="story-desk-export" aria-describedby="backup-description" onClick={download}>Export all drafts</button>
      </header>
      <p id="backup-description">
        Private backup includes all pitches, unpublished text, sources, shot lists, credits,
        approval status and every channel’s edits. Use Copy for only the visible channel text.
        Local approval never publishes.
      </p>
      {pending && (
        <section role="alert" data-testid="story-desk-unsaved">
          <p>{pending==="conflict"
            ? "Saved pitches changed in another tab. Export this draft before loading the other version."
            : "Save failed. Keep this tab open and export a backup before leaving."}</p>
          <button type="button" data-testid="story-desk-retry" onClick={()=>save(rows)}>Retry save</button>
          <button type="button" data-testid="story-desk-discard" onClick={discard}>Discard unsaved changes and reload</button>
        </section>
      )}
      <details>
        <summary>Source directory · {sources.length}</summary>
        <input data-testid="story-desk-filter"
          type="search"
          placeholder="Find a source or topic"
          aria-label="Find a source or topic"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        {sources
          .filter((row) =>
            row.join(" ").toLowerCase().includes(filter.toLowerCase()),
          )
          .map((r) => (
            <section key={r[1]}>
              <b>{r[1]}</b> · {r[0]}
              <p>
                {r[9]} · {r[10]}
              </p>
              {[
                "Website",
                "Instagram",
                "Facebook",
                "TikTok",
                "X",
                "YouTube",
              ].map((name, i) =>
                r[i + 3]?.startsWith("https://") ? (
                  <a
                    key={name}
                    href={r[i + 3]}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {name} ↗
                  </a>
                ) : null,
              )}
            </section>
          ))}
      </details>
      <div className={s.layout}>
        <aside>
          {rows.map((r, i) => (
            <button data-testid="story-desk-choose"
              disabled={!!pending}
              key={r.id}
              aria-pressed={i === active}
              onClick={() => {
                setWorkspace({rows,active:i,base});
                setStatus("");
              }}
            >
              <small>
                {r.date < today
                  ? "Recheck"
                  : r.approved && ready(r, today)
                    ? "Approved"
                    : "Draft"}
              </small>
              {r.title || "Untitled pitch"}
            </button>
          ))}
        </aside>
        <div className={s.paper}>
          {issue.some((st) => st.slug === p.id) && (
            <Link to="/around-town/$storySlug" params={{ storySlug: p.id }}>
              View original preview →
            </Link>
          )}
          <label>
            Headline
            <input data-testid="story-desk-title"
              value={p.title}
              onChange={(e) =>
                change({ title: e.target.value, checked: false })
              }
            />
          </label>
          <label>
            Opening line
            <input data-testid="story-desk-hook"
              value={p.hook}
              onChange={(e) => change({ hook: e.target.value })}
            />
          </label>
          <label>
            Article or reporting notes
            <textarea data-testid="story-desk-body"
              rows={9}
              value={p.body}
              onChange={(e) => change({ body: e.target.value, checked: false })}
            />
          </label>
          <label>
            Evidence · one HTTPS link per line
            <textarea data-testid="story-desk-source"
              rows={3}
              value={p.source}
              onChange={(e) =>
                change({ source: e.target.value, checked: false })
              }
            />
          </label>
          <label>
            Recheck after
            <input data-testid="story-desk-date"
              type="date"
              value={p.date}
              onChange={(e) => change({ date: e.target.value, checked: false })}
            />
          </label>
          <label>
            Visual rights
            <select data-testid="story-desk-rights"
              value={p.rights}
              onChange={(e) =>
                change({ rights: e.target.value as Pitch["rights"] })
              }
            >
              <option value="unverified">Permission needed</option>
              <option value="own">Original visuals</option>
              <option value="licensed">Permission obtained</option>
              <option value="text">Text only</option>
            </select>
          </label>
          <label>
            Credit and permission record
            <input data-testid="story-desk-credit"
              value={p.credit}
              onChange={(e) => change({ credit: e.target.value })}
            />
          </label>
          <label>
            Shot list
            <textarea data-testid="story-desk-shots"
              rows={3}
              value={p.shots}
              onChange={(e) => change({ shots: e.target.value })}
            />
          </label>
          <label>
            <input data-testid="story-desk-checked"
              type="checkbox"
              checked={p.checked}
              onChange={(e) => change({ checked: e.target.checked })}
            />{" "}
            Facts and dates verified
          </label>
          <button data-testid="story-desk-approval"
            disabled={!ready(p, today)}
            onClick={() => change({ approved: !p.approved })}
          >
            {p.approved && ready(p, today)
              ? "Return to draft"
              : "Approve local draft"}
          </button>
          {!ready(p, today) && (
            <p>
              Verify the facts, complete the story and source, clear visual
              rights or use text only, and check the date.
            </p>
          )}
        </div>
        <div className={s.paper}>
          <h2>Social drafts</h2>
          <label>
            Channel
            <select data-testid="story-desk-channel"
              value={channel}
              onChange={(e) => setChannel(e.target.value as typeof channel)}
            >
              {channels.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Draft copy
            <textarea data-testid="story-desk-preview"
              rows={12}
              value={text}
              onChange={(e) =>
                change({ edits: { ...p.edits, [channel]: e.target.value } })
              }
            />
          </label>
          <button data-testid="story-desk-copy"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(text);
                setStatus("Draft copied");
              } catch {
                setStatus("Select the draft and copy it manually.");
              }
            }}
          >
            Copy
          </button>
          <button data-testid="story-desk-reset"
            onClick={() => {
              const edits = { ...p.edits };
              delete edits[channel];
              change({ edits });
            }}
          >
            Reset this draft
          </button>
          <p data-testid="story-desk-status" role="status">{status}</p>
          {p.rights === "unverified" && (
            <p>
              Original clip is unverified. Track down the creator before reuse.
            </p>
          )}
          {p.rights === "text" && (
            <p>Text only. Visual drafts are for planning.</p>
          )}
          <p>
            Custom channel edits stay as written when the article changes. Check
            each draft before sharing.
          </p>
        </div>
      </div>
    </main>
  );
}
