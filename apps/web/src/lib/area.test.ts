import { expect, it } from "vitest";
import reviewed from "./reviewed-areas.json";
import { inArea } from "./area";
it("matches checked branches and excludes moved pins", () => {
  for (const [id, v] of Object.entries(reviewed)) {
    const venue = { ...v, id, city: v.area.includes("Clovis") ? "Clovis" : "Fresno" };
    expect(inArea(venue, v.area)).toBe(true);
    expect(inArea({ ...venue, lat: 35 }, v.area)).toBe(false);
    expect(inArea(venue, "Clovis")).toBe(v.area.includes("Clovis"));
  }
});
