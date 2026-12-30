import { admission, confirmedFree } from "@fresno-events/shared";
import type { Event } from "@fresno-events/shared";

export type EventPriceFields = Pick<
  Event,
  "isFree" | "priceMin" | "priceMax" | "ticketUrl" | "externalUrl" | "descriptionText"
> & {
  priceNotes?: string;
  source?: string;
};

export function eventIsFree(event: EventPriceFields): boolean {
  return confirmedFree(event);
}

function formatNumericPrice(event: EventPriceFields): string {
  if (event.priceMin === 0 && (event.priceMax ?? 0) > 0) return `$0–$${event.priceMax}`;
  if ((event.priceMin ?? 0) <= 0) return "";
  if (typeof event.priceMin === "number" && typeof event.priceMax === "number") {
    return event.priceMin === event.priceMax ? `$${event.priceMin}` : `$${event.priceMin}-${event.priceMax}`;
  }
  if (typeof event.priceMin === "number") {
    return `$${event.priceMin}`;
  }
  return "";
}

/** List rows/cards: show $40+ when a range is stored; detail keeps full min–max. */
function formatListNumericPrice(event: EventPriceFields): string {
  if (event.priceMin === 0 && (event.priceMax ?? 0) > 0) return `$0–$${event.priceMax}`;
  if ((event.priceMin ?? 0) <= 0) return "";
  if (typeof event.priceMin === "number" && typeof event.priceMax === "number") {
    return event.priceMin === event.priceMax ? `$${event.priceMin}` : `$${event.priceMin}+`;
  }
  if (typeof event.priceMin === "number") {
    return `$${event.priceMin}`;
  }
  return "";
}

/** List rows/cards when price is unknown but a ticket URL exists. */
export const LIST_TICKET_PRICE_LABEL = "See Tickets for price";

export function isListTicketPriceLabel(label: string): boolean {
  return label === LIST_TICKET_PRICE_LABEL;
}

/** Label for list rows and cards. */
export function formatListPrice(event: EventPriceFields): string {
  if (admission(event) === "purchase") return "Purchase required";
  if (admission(event) === "registration") return "Free · registration required";
  if (eventIsFree(event)) {
    return "Free";
  }
  const numeric = formatListNumericPrice(event);
  if (numeric) {
    return numeric;
  }
  if (event.source === "api:fresno-library") return "Check registration";
  if (event.ticketUrl?.trim()) {
    return LIST_TICKET_PRICE_LABEL;
  }
  return "";
}

/** Fuller copy for the event detail quick-facts block. */
export function formatDetailPrice(event: EventPriceFields): string {
  if (admission(event) === "purchase") return "Purchase required";
  if (admission(event) === "registration") return "Free · registration required";
  if (eventIsFree(event)) {
    return "Free";
  }
  const numeric = formatNumericPrice(event);
  if (numeric) {
    return numeric;
  }
  const notes = event.priceNotes?.trim();
  if (notes) {
    return notes;
  }
  if (event.source === "api:fresno-library") return "Check registration";
  if (event.ticketUrl?.trim()) {
    return "See tickets for price";
  }
  return "";
}
