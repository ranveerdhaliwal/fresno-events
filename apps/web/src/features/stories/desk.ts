import type { Story } from "./issues";
export const channels = [
  "Instagram",
  "Facebook",
  "X",
  "TikTok",
  "YouTube Shorts",
] as const;
export interface Pitch {
  id: string;
  title: string;
  hook: string;
  body: string;
  source: string;
  shots: string;
  date: string;
  rights: "unverified" | "own" | "licensed" | "text";
  credit: string;
  checked: boolean;
  approved: boolean;
  edits: Partial<Record<(typeof channels)[number], string>>;
}
export function fromStory(story: Story): Pitch {
  return {
    id: story.slug,
    title: story.title,
    hook: story.hook,
    body: [story.intro, ...story.paragraphs.flat()].join("\n\n"),
    source: story.sources.map((x) => x[1]).join("\n"),
    shots: story.shots,
    date: story.through,
    checked: false,
    rights: "own",
    credit: "What Up Fresno illustration",
    approved: false,
    edits: {},
  };
}
export function ready(p: Pitch, day: string) {
  return (
    p.date >= day &&
    p.checked &&
    [p.title, p.body, p.hook].every((t) => t.trim()) &&
    p.source
      .trim()
      .split(/\n/)
      .every((s) => {
        try {
          return new URL(s.trim()).protocol === "https:";
        } catch {
          return false;
        }
      }) &&
    p.rights !== "unverified" &&
    (p.rights === "text" || Boolean(p.credit.trim()))
  );
}
export function drafts(p: Pitch) {
  const intro = p.body.split("\n")[0] ?? "";
  const link = p.source.split("\n")[0] ?? "";
  const short = (p.hook + " " + intro).slice(0, 245);
  const script = [p.hook, intro].join("\n");
  return {
    Instagram: p.hook + "\n\n" + intro + "\n\nFull story at What Up Fresno.",
    Facebook: p.title + "\n\n" + intro + "\n\n" + link,
    X: short + (short.length === 245 ? "…" : "") + " " + link,
    TikTok: script + "\n\nShot list\n" + p.shots,
    "YouTube Shorts": p.title + "\n\n" + script + "\n\nSources\n" + p.source,
    ...p.edits,
  };
}
