import type { Event } from "./event.types.js";
type Evidence = Pick<
  Event,
  "isFree" | "priceMin" | "priceMax" | "externalUrl" | "ticketUrl" | "descriptionText"
> & { priceNotes?: string };

export function admission(event: Evidence) {
  const text = [event.priceNotes, event.descriptionText]
    .filter(Boolean)
    .join(" ")
    .replace(/\bno (?:minimum )?purchase (?:is )?required\b/gi, "");
  if (
    /\b(?:purchase (?:is )?required|required purchase|minimum (?:purchase|spend)|(?:drink|item) minimum|with (?:a )?purchase|must purchase)\b/i.test(
      text
    )
  )
    return "purchase";
  if ((event.priceMin ?? 0) > 0 || (event.priceMax ?? 0) > 0) return "paid";
  if (!event.isFree || ![event.externalUrl, event.ticketUrl].some((s) => s && /^https?:\/\/[^\s]+/i.test(s)))
    return "unknown";
  return /\b(?:registration (?:is )?required|register (?:online|in advance)|rsvp required)\b/i.test(text)
    ? "registration"
    : "free";
}
export function confirmedFree(event: Evidence) {
  const kind = admission(event);
  return kind === "free" || kind === "registration";
}
