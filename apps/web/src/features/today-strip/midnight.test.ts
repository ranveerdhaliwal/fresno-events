import { afterEach, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useForwardDayEvents } from "./useForwardDayEvents";
import { useHomepageCuration } from "@/features/featured-events/useHomepageCuration";
import { listWeekEvents } from "@/services/events.service";

const observe = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-query", () => ({
  useQuery: (opts: unknown) => {
    observe(opts);
    return {};
  },
}));
vi.mock("@/features/discovery/useCatalog", () => ({ useCatalog: () => ({}) }));
vi.mock("@/services/events.service", () => ({ listWeekEvents: vi.fn() }));

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});
it("rolls both the lineup and featured events over at Pacific midnight", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-01T07:59:59.950Z"));
  renderHook(() => {
    useForwardDayEvents();
    useHomepageCuration();
  });
  const keys = () =>
    observe.mock.calls.slice(-2).map(([opts]) => opts.queryKey);
  const before = keys();
  act(() => {
    vi.advanceTimersByTime(200);
  });
  const after = keys();
  expect(after[0]).not.toEqual(before[0]);
  expect(after[1]).not.toEqual(before[1]);
});
it("ends the 14-day strip at the next exclusive Pacific midnight across DST", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-03-01T18:00:00Z"));
  renderHook(useForwardDayEvents);
  observe.mock.calls[0]![0].queryFn({ signal: new AbortController().signal });
  expect(listWeekEvents).toHaveBeenCalledWith(
    expect.objectContaining({
      from: new Date("2026-03-01T08:00:00Z"),
      until: new Date("2026-03-15T07:00:00Z"),
    }),
  );
});
