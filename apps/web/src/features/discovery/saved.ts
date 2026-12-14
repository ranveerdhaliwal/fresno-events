import { isPreview, publicApiUrl } from "@/lib/preview-api";
import type { Event } from "@fresno-events/shared";
import { canonicalUrl } from "@fresno-events/shared";
export type Saved = Pick<Event, "id" | "title" | "slug" | "startTs">;
export const key = "whatupfresno.saved.v1";
export function readSaved(): Saved[] {
  try {
    const records = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(records)
      ? records
          .filter(
            (x) =>
              x &&
              ["id", "title", "slug", "startTs"].every((k) => typeof x[k] === "string") &&
              Number.isFinite(Date.parse(x.startTs))
          )
          .slice(0, 40)
      : [];
  } catch {
    return [];
  }
}
export function storeSaved(records: Saved[]) {
  if (records.length > 40) throw Error("Remove a saved event before adding another.");
  try {
    localStorage.setItem(
      key,
      JSON.stringify(records.map(({ id, title, slug, startTs }) => ({ id, title, slug, startTs })))
    );
  } catch {
    throw Error("This browser could not save your changes. Enable site storage and try again.");
  }
}
export type Update = {
  id: string;
  status: string;
  canonicalId?: string;
  title?: string;
  slug?: string;
  startTs?: string;
};
export async function checkSaved(items: Saved[], signal: AbortSignal): Promise<Update[]> {
  const ids = items.map((item) => item.id);
  const origin = import.meta.env.VITE_API_URL?.trim();
  if (!origin) throw Error("Connect to check dates.");
  const url = publicApiUrl("/events/plan/status", origin);
  url.searchParams.set("ids", ids.join(","));
  const response = await fetch(url, { signal, cache: "no-store" });
  // Older deployments have a public slug resolver, including merge aliases.
  // A missing page cannot prove cancellation, so label it unavailable.
  if (response.status === 404 && isPreview()) {
    return Promise.all(
      items.map(async ({ id, slug }) => {
        const detail = await fetch(publicApiUrl("/events/" + encodeURIComponent(slug), origin), {
          signal,
          cache: "no-store"
        });
        if (detail.status === 404) return { id, status: "unavailable" };
        if (!detail.ok) throw Error("Could not check saved dates");
        const { event } = (await detail.json()).data;
        return {
          id,
          canonicalId: event.id,
          status: event.status,
          title: event.title,
          slug: event.slug,
          startTs: event.startTs
        };
      })
    );
  }
  if (!response.ok) throw Error("Could not check saved dates");
  const payload = await response.json();
  if (!payload.ok || !Array.isArray(payload.data)) throw Error("Could not check saved dates");
  return payload.data;
}
export function draft(event?: Saved) {
  const subject = event ? "Event correction · " + event.title : "Submit a Fresno event";
  const body = event
    ? [
        "Listing " + canonicalUrl("/event/" + event.slug),
        "Event ID " + event.id,
        "Change or cancellation",
        "Correct Pacific date and time",
        "Organizer confirmation URL",
        "Contact (private)"
      ]
    : [
        "Title",
        "Organizer URL",
        "Pacific dates and times",
        "Venue and street address",
        "Admission and registration",
        "Image URL and permission to use",
        "Contact (private)"
      ];
  return (
    "mailto:hello@whatupfresno.com?subject=" +
    encodeURIComponent(subject) +
    "&body=" +
    encodeURIComponent(body.join("\n\n"))
  );
}
