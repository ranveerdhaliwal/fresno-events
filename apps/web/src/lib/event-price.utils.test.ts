// @vitest-environment node
import { describe, expect, it } from "vitest";

import { getMockEventList } from "@/services/events.mock";

import {
  eventIsFree,
  formatDetailPrice,
  formatListPrice,
  LIST_TICKET_PRICE_LABEL
} from "./event-price.utils";

describe("event-price.utils", () => {
  const base = {...getMockEventList()[0]!.event, externalUrl:"https://example.org/organizer"};

  it("requires explicit evidence and distinguishes mandatory costs",()=>{
    const zero={priceMin:0,priceMax:0,isFree:true};
    expect(eventIsFree(zero)).toBe(false);
    expect(eventIsFree({...base,...zero})).toBe(true);
    expect(eventIsFree({...base,...zero,descriptionText:"No purchase is required."})).toBe(true);
    expect(eventIsFree({...base,...zero,descriptionText:"No purchase required to enter. Two drink minimum."})).toBe(false);
    expect(eventIsFree({...base,...zero,isFree:false})).toBe(false);
    expect(eventIsFree({...base,...zero,priceMax:5})).toBe(false);
    expect(formatDetailPrice({...base,...zero,priceNotes:"Two drink minimum"})).toBe("Purchase required");
    expect(formatListPrice({...base,...zero,priceNotes:"Registration required"})).toBe("Free · registration required");
  });

  it("formats list price as Free, dollars, or ticket hint", () => {
    expect(formatListPrice({ ...base, isFree: true, priceMin: 0, priceMax: 0 })).toBe("Free");
    expect(formatListPrice({ ...base, isFree: false, priceMin: 100, priceMax: 110 })).toBe("$100+");
    expect(formatDetailPrice({ ...base, isFree: false, priceMin: 100, priceMax: 110 })).toBe("$100-110");
    expect(formatListPrice({ ...base, isFree: false, priceMin: 77, priceMax: 77 })).toBe("$77");
    expect(formatDetailPrice({ ...base, isFree: false, priceMin: 77, priceMax: 77 })).toBe("$77");
    expect(formatListPrice({ ...base, isFree: false, priceMin: 40, priceMax: 40 })).toBe("$40");
    expect(formatDetailPrice({ ...base, isFree: false, priceMin: 40, priceMax: 40 })).toBe("$40");
    expect(formatListPrice({ ...base, isFree: false, priceMin: 40, priceMax: 55 })).toBe("$40+");
    const { priceMin: _min, priceMax: _max, isFree: _free, ...noPrice } = base;
    expect(
      formatListPrice({
        ...noPrice,
        isFree: false,
        ticketUrl: "https://tickets.example.com/show"
      })
    ).toBe(LIST_TICKET_PRICE_LABEL);
    expect(formatListPrice({ ...noPrice, isFree: false })).toBe("");
  });

  it("formats detail price with notes or ticket fallback", () => {
    const { priceMin: _min, priceMax: _max, isFree: _free, ...noPrice } = base;
    expect(
      formatDetailPrice({
        ...noPrice,
        isFree: false,
        ticketUrl: "https://tickets.example.com/show"
      })
    ).toBe("See tickets for price");
    expect(
      formatDetailPrice({
        ...noPrice,
        isFree: false,
        priceNotes: "Donations welcome"
      })
    ).toBe("Donations welcome");
  });
});

it("sends library visitors to registration without inferring free admission",()=>{
 const program={source:"api:fresno-library",ticketUrl:"https://fresnolibrary.libcal.com/event/123"};
 expect(formatListPrice(program)).toBe("Check registration");
 expect(formatDetailPrice(program)).toBe("Check registration");
 expect(formatListPrice({...program,priceMin:5})).toBe("$5");
});
