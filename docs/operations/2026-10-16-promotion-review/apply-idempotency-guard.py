from pathlib import Path
import socket
s=socket.socket();s.settimeout(.2)
try:
 s.connect(('127.0.0.1',8788));raise RuntimeError('Stop the idle worker before applying source edits')
except OSError:pass
finally:s.close()
root=Path(__file__).resolve().parents[3]
p=root/'workers/ingest/src/candidates/candidate-upsert.utils.ts';s=p.read_text().replace('  let event = applyIngestDefaults(rawEvent);','''  // The coordinator persists the same source payload again after venue enrichment.
  // A matching source fingerprint must keep the reviewed/enriched payload intact.
  let event = applyIngestDefaults(existing && !contentChanged
    ? { ...existing.normalized_event, source: rawEvent.source, sourceEventId: rawEvent.sourceEventId }
    : rawEvent);''').replace('auditKind === "new" || shouldResetConfidenceOnChangedUpsert(status)','auditKind === "new" || (contentChanged && shouldResetConfidenceOnChangedUpsert(status))');p.write_text(s)
p=root/'workers/ingest/src/candidates/candidate-upsert.utils.test.ts';s=p.read_text().replace('describe("candidate-upsert.utils", () => {','''describe("candidate-upsert.utils", () => {
  it("keeps the enriched title, category, tags and confidence on an unchanged source re-upsert", async () => {
    const existing = existingRow({ normalized_event: { ...base, title: "Reviewed title", category: "comedy", tags: ["Comedy"] } });
    const row = await buildCandidateUpsertRow({ auditKind: "unchanged", runId: "run-2", event: base,
      fingerprint: "fp-1", status: "pending_review", existing, contentChanged: false, occurrence: baseOccurrence });
    expect(row.normalized_event).toMatchObject({ title: "Reviewed title", category: "comedy", tags: ["Comedy"] });
    expect(row.title).toBe("Reviewed title");
    expect(row.confidence_score).toBe(0.98);
    expect(row.review_notes).toBe("[ai] enriched");
  });
  it("uses changed source content and clears stale enrichment for a real update", async () => {
    const existing = existingRow({ normalized_event: { ...base, title: "Old reviewed title", category: "comedy", tags: ["Comedy"] } });
    const row = await buildCandidateUpsertRow({ auditKind: "changed", runId: "run-2", event: { ...base, title: "New source title" },
      fingerprint: "fp-2", status: "needs_changes", existing, contentChanged: true, occurrence: baseOccurrence });
    expect(row.title).toBe("New source title");
    expect(row.review_notes).toBeNull();
    expect((row.normalized_event as { tags: string[] }).tags).not.toContain("Comedy");
  });''');p.write_text(s)
print('Preserve reviewed enrichment on unchanged coordinator upserts')
