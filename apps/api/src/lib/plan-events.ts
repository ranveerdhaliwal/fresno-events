import type { Env } from "../env";
import { planRows } from "./supabase-events";
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
export function planIds(ids?: string) {
  const unique = [...new Set(ids?.split(",") ?? [])];
  return unique.length && unique.length <= 40 && unique.every((id) => uuid.test(id)) ? unique : null;
}

export async function resolvePlan(env: Env, ids: string[]) {
  // Resolve verified merge pointers while retaining the original selection ID.
  const records = await planRows(env, ids);
  const byId = new Map(records.map((row) => [row.id, row]));
  const canonical = new Map<string, string>();
  for (const row of records) {
    const target = (row.source_refs as Record<string, unknown> | null)?.canonical_event_id;
    if (row.status === "superseded" && typeof target === "string" && uuid.test(target))
      canonical.set(row.id, target);
  }
  const targets = [...new Set(canonical.values())].filter((id) => !byId.has(id));
  if (targets.length) for (const row of await planRows(env, targets)) byId.set(row.id, row);
  return ids.map((id) => {
    const e = byId.get(canonical.get(id) ?? id);
    if (!e || e.status === "superseded") return { id, status: "unavailable" };
    if (e.status === "cancelled" || e.status === "inferred_cancelled") return { id, status: e.status };
    return { id, canonicalId: e.id, status: e.status, title: e.title, slug: e.slug, startTs: e.start_ts };
  });
}
