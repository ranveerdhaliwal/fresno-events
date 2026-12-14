import {it,expect} from "vitest";
import {guideWindow} from "./guides";
it("starts live lights at Pacific midnight and archives only after the last session",()=>{
 expect(guideWindow("lights","2026-12-14").from.toISOString()).toBe("2026-12-14T08:00:00.000Z");
 expect(guideWindow("lights","2027-01-03").archive).toBe(false);
 expect(guideWindow("lights","2027-01-04").archive).toBe(true);
});
