import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { usePacificDay } from "@/hooks/usePacificDay";
import { issue } from "./issues";
import { channels, drafts, fromStory, ready, type Pitch } from "./desk";
import directory from "../../../../../docs/research/2026-12-26-around-town/sources.csv?raw";
import s from "./StoryDesk.module.css";
const key = "wuf-story-desk-v1";
const sources = directory
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((row) =>
    row
      .split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/)
      .map((v) => v.replace(/^"|"$/g, "")),
  );
function initialize(): Pitch[] {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? "null") as
      Pitch[] | null;
    if (Array.isArray(data) && data.length) return data;
  } catch {
    /* Storage may be blocked */
  }
  return issue.map(fromStory);
}
export default function StoryDesk() {
  const today = usePacificDay();
  const [rows, setRows] = useState(initialize);
  const [active, setActive] = useState(0);
  const [channel, setChannel] =
    useState<(typeof channels)[number]>("Instagram");
  const [status, setStatus] = useState("");
  const [filter, setFilter] = useState("");
  const p = rows[active]!;
  const text = drafts(p)[channel];
  function save(next: Pitch[]) {
    setRows(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setStatus("Saved in this browser");
    } catch {
      setStatus("Storage unavailable. Export before leaving.");
    }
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
    save([next, ...rows]);
    setActive(0);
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
    <main className={s.desk}>
      <header>
        <h1>Story desk</h1>
        <button onClick={add}>+ New pitch</button>
        <button onClick={download}>Export drafts</button>
      </header>
      <p>
        Local workspace · Edits stay in this browser. Export to keep a copy.
        Approval here never posts or changes the site.
      </p>
      <details>
        <summary>Source directory · {sources.length}</summary>
        <input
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
            <button
              key={r.id}
              aria-pressed={i === active}
              onClick={() => {
                setActive(i);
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
            <input
              value={p.title}
              onChange={(e) =>
                change({ title: e.target.value, checked: false })
              }
            />
          </label>
          <label>
            Opening line
            <input
              value={p.hook}
              onChange={(e) => change({ hook: e.target.value })}
            />
          </label>
          <label>
            Article or reporting notes
            <textarea
              rows={9}
              value={p.body}
              onChange={(e) => change({ body: e.target.value, checked: false })}
            />
          </label>
          <label>
            Evidence · one HTTPS link per line
            <textarea
              rows={3}
              value={p.source}
              onChange={(e) =>
                change({ source: e.target.value, checked: false })
              }
            />
          </label>
          <label>
            Recheck after
            <input
              type="date"
              value={p.date}
              onChange={(e) => change({ date: e.target.value, checked: false })}
            />
          </label>
          <label>
            Visual rights
            <select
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
            <input
              value={p.credit}
              onChange={(e) => change({ credit: e.target.value })}
            />
          </label>
          <label>
            Shot list
            <textarea
              rows={3}
              value={p.shots}
              onChange={(e) => change({ shots: e.target.value })}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={p.checked}
              onChange={(e) => change({ checked: e.target.checked })}
            />{" "}
            Facts and dates verified
          </label>
          <button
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
            <select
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
            <textarea
              rows={12}
              value={text}
              onChange={(e) =>
                change({ edits: { ...p.edits, [channel]: e.target.value } })
              }
            />
          </label>
          <button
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
          <button
            onClick={() => {
              const edits = { ...p.edits };
              delete edits[channel];
              change({ edits });
            }}
          >
            Reset this draft
          </button>
          <p role="status">{status}</p>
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
