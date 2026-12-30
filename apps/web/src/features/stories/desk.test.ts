import { it, expect } from "vitest";
import { channels, fromStory, drafts, ready } from "./desk";
import { issue } from "./issues";
it("requires evidence, clearance and freshness", () => {
  const p = fromStory(issue[0]!);
  expect(ready(p, p.date)).toBe(false);
  p.checked = true;
  expect(ready(p, p.date)).toBe(true);
  expect(ready(p, "2099-01-01")).toBe(false);
  expect(ready({ ...p, rights: "unverified" }, p.date)).toBe(false);
  expect(ready({ ...p, source: "javascript:alert(0)" }, p.date)).toBe(false);
});
it("has distinct permanent links with five channel drafts and evidence for each", () => {
  expect(new Set(issue.map((s) => s.slug)).size).toBe(issue.length);
  for (const s of issue) {
    expect(s.sources.length).toBeGreaterThan(0);
    expect(Object.keys(drafts(fromStory(s)))).toEqual(channels);
    expect(s.date <= s.through).toBe(true);
  }
});
