import type { Venue } from "@fresno-events/shared";
import reviewed from "./reviewed-areas.json";
export const areas = ["Clovis", "Old Town Clovis", "Downtown Fresno", "Tower District"];
export function inArea(venue: Pick<Venue, "id" | "address" | "lat" | "lng" | "city">, area?: string) {
  if (!area) return true;
  const v = Object.hasOwn(reviewed, venue.id) ? reviewed[venue.id as keyof typeof reviewed] : undefined;
  if (
    !v ||
    !venue.address ||
    venue.address !== v.address ||
    venue.lat == null ||
    venue.lng == null ||
    Math.abs(venue.lat - v.lat) > 0.001 ||
    Math.abs(venue.lng - v.lng) > 0.001
  )
    return false;
  if (venue.city.toLowerCase() !== (v.area.includes("Clovis") ? "clovis" : "fresno")) return false;
  return v.area === area || (area === "Clovis" && v.area === "Old Town Clovis");
}
