// Private offline review. This command never calls an API or approves anything.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
export function summarize(queue, decisions, now = new Date()) {
  const actions = [
    "Add",
    "Correct",
    "Update",
    "Link",
    "Reject",
    "Keep",
    "Skip",
    "Expire",
  ];
  const review = new Map(decisions.map((d) => [d.id, d]));
  if (
    new Set(queue.map((x) => x.id)).size !== queue.length ||
    review.size !== decisions.length ||
    review.size !== queue.length
  )
    throw Error("Expected one decision per candidate");
  const slots = new Set(),
    counts = Object.fromEntries(actions.map((k) => [k, 0]));
  const rows = queue.map((c) => {
    const d = review.get(c.id),
      e = c.normalized_event;
    if (
      !d ||
      !actions.includes(d.action) ||
      !d.reason?.trim() ||
      !d.updated_at ||
      c.updated_at !== d.updated_at
    )
      throw Error("Missing or stale decision for " + c.id);
    let { action, reason } = d;
    const start = Date.parse(e.startTs);
    if (!Number.isFinite(start)) throw Error("Invalid start for " + c.id);
    if (start <= +now) {
      action = "Expire";
      reason =
        Date.parse(e.endTs) > +now
          ? "Already under way. Recheck after the listed end."
          : "Start passed. Close the stale proposal after confirming completion. Preserve published history.";
    }
    if (action === "Add") {
      const slot = JSON.stringify([
        e.title.trim().toLowerCase(),
        start,
        e.venueName.trim().toLowerCase(),
      ]);
      if (
        c.status !== "pending_review" ||
        c.matched_event_id ||
        c.canonical_candidate_id ||
        c.detail_status === "pending" ||
        !Number.isFinite(e.venueLat) ||
        !Number.isFinite(e.venueLng) ||
        (e.endTs && !(Date.parse(e.endTs) > start)) ||
        slots.has(slot)
      )
        throw Error("Unsafe addition " + c.id + " " + e.title);
      slots.add(slot);
    }
    counts[action]++;
    return {
      id: c.id,
      status: c.status,
      updated_at: c.updated_at,
      action,
      reason,
      title: e.title,
      start: e.startTs,
      venue: e.venueName,
      source: e.externalUrl || e.ticketUrl || "",
      matched: c.matched_event_id ?? null,
    };
  });
  return { checked: now.toISOString(), counts, rows };
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const [queue, decisions, file] = process.argv.slice(2);
  const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
  const packet = summarize(read(queue), read(decisions));
  fs.writeFileSync(file, JSON.stringify(packet, null, 2), {
    mode: 0o600,
    flag: "wx",
  });
  console.log(packet.checked, packet.counts);
}
