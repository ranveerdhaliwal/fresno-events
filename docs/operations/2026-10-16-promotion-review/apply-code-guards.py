"""Apply only after local ingest is stopped, to avoid interrupting a live request."""
from pathlib import Path
import urllib.request,urllib.error
try:
 urllib.request.urlopen('http://127.0.0.1:8788/health',timeout=2)
 raise RuntimeError('Stop the idle ingest worker before applying source changes')
except urllib.error.URLError: pass
root=Path(__file__).resolve().parents[3]
p=root/'workers/ingest/src/candidates.ts';s=p.read_text();s=s.replace('async function fetchExistingCandidatesForSource(','export async function fetchExistingCandidatesForSource(')
start=s.index('  const response = await fetch(',s.index('export async function fetchExistingCandidatesForSource('));end=s.index('  const map = new Map<string, ExistingCandidateRow>();',start)
s=s[:start]+'''  // Supabase caps responses at 1,000 rows even when a larger limit is requested.
  // Missing an existing row here would reset its review and publication metadata.
  const rows: ExistingCandidateRowRaw[] = [];
  params.set("limit", "1000");
  params.set("order", "id.asc");
  for (let offset = 0; ; offset += 1000) {
    params.set("offset", String(offset));
    const response = await fetch(`${config.url}/rest/v1/event_candidates?${params}`, {
      headers: supabaseHeaders(config)
    });
    if (!response.ok) {
      throw new Error(`Could not load existing candidates for ${source}: HTTP ${response.status}`);
    }
    const page = (await response.json()) as ExistingCandidateRowRaw[];
    rows.push(...page);
    if (page.length < 1000) break;
  }
''' + s[end:];p.write_text(s)
p=root/'workers/ingest/src/candidates/existing-candidates-fetch.utils.test.ts';p.write_text('''import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchExistingCandidatesForSource } from "@/candidates";
const config = { url: "https://example.supabase.co", serviceRoleKey: "test" };
describe("existing candidate pagination", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("loads beyond the server's 1000-row cap and retains existing review metadata", async () => {
    const rows = Array.from({ length: 1001 }, (_, i) => ({ id: `id-${i}`, source: "venunite",
      source_event_id: `vu:${i}`, status: "needs_changes", matched_event_id: `published-${i}`,
      normalized_event: { source: "venunite", sourceEventId: `vu:${i}`, title: "Show",
        venueName: "Venue", startTs: "2026-11-01T03:00:00Z", category: "music" } }));
    const urls: URL[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      const parsed = new URL(url); urls.push(parsed);
      const offset = Number(parsed.searchParams.get("offset"));
      return Response.json(rows.slice(offset, offset + 1000));
    }));
    const result = await fetchExistingCandidatesForSource(config, "venunite");
    expect(result.size).toBe(1001);
    expect(result.get("venunite:vu:1000")?.matched_event_id).toBe("published-1000");
    expect(urls.map(u => u.searchParams.get("offset"))).toEqual(["0", "1000"]);
    expect(urls.every(u => u.searchParams.get("order") === "id.asc")).toBe(true);
  });
  it("stops persistence if existing review metadata cannot be read", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("unavailable", { status: 503 })));
    await expect(fetchExistingCandidatesForSource(config, "venunite")).rejects.toThrow("HTTP 503");
  });
});
''')
p=root/'workers/ingest/src/scrapers/fresno-fair-detail.utils.ts';s=p.read_text();s=s.replace('  const descriptionText = pickFresnoFairDescription(listing.descriptionText, detail.descriptionText);','''  const selectedDescription = pickFresnoFairDescription(listing.descriptionText, detail.descriptionText);
  const stagePrefix = listing.descriptionText?.match(/^Location at the Fair: [^\\n]+/)?.[0];
  const descriptionText = stagePrefix && selectedDescription && !selectedDescription.startsWith(stagePrefix)
    ? `${stagePrefix}\\n\\n${selectedDescription}` : selectedDescription;''');p.write_text(s)
p=root/'workers/ingest/src/scrapers/fresno-fair-detail.utils.test.ts';s=p.read_text();i=s.index('describe(');j=s.index('=> {',i)+4;s=s[:j]+'''
  it("preserves the scheduled stage when a longer detail description is preferred", () => {
    const listing = { source: "scrape:www.fresnofair.com" as const, sourceEventId: "venue:big-fresno-fair:3325:2026-10-18:time-1930",
      title: "Monster Trucks", venueName: "Big Fresno Fair", startTs: "2026-10-18T19:30:00Z",
      category: "festival" as const, descriptionText: "Location at the Fair: Grandstand.\\n\\nShort copy." };
    const detail = { descriptionText: "A longer official event description. ".repeat(20) };
    expect(mergeFresnoFairDetail(listing, detail).descriptionText).toBe(`Location at the Fair: Grandstand.\\n\\n${detail.descriptionText.trim()}`);
  });
''' + s[j:];p.write_text(s)
print('Applied source pagination and Fair stage guards with regression tests')
