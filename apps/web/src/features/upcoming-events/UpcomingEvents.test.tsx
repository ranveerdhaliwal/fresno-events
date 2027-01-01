import { describe, expect, it, vi } from "vitest";

import { getMockEventList } from "@/services/events.mock";
import { formatMonthLong } from "@/lib/event-time";
import { renderWithSiteRouter } from "@/tests/router-render";
import { fireEvent } from "@testing-library/react";
import { screen } from "@/tests/render";

import { UpcomingEvents } from "./UpcomingEvents";

const { navigate, request } = vi.hoisted(() => ({ navigate: vi.fn(), request: { loading: false, failed: false } }));
const sample = getMockEventList()[0]!;

vi.mock("./useEventSections", () => ({
  useEventSections: () =>
    request.loading
      ? { isLoading: true }
      : {
          isError: request.failed,
          refetch: vi.fn(),
          data: {
            today: {
              preview: [sample],
              hidden: 0,
              total: 1,
              fromIso: "2026-07-28",
              untilIso: "2026-07-28"
            },
            week: {
              preview: [sample],
              hidden: 39,
              total: 40,
              fromIso: "2026-07-28",
              untilIso: "2026-08-03"
            },
            weekend: {
              preview: [sample],
              hidden: 12,
              total: 13,
              fromIso: "2026-08-01",
              untilIso: "2026-08-02"
            }
          },
          isLoading: false
        }
}));

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>();
  return {
    ...actual,
    useNavigate: () => navigate
  };
});

describe("UpcomingEvents", () => {
  it("accepts a weekend selection while the default feed is still loading", async () => {
    request.loading = true;
    try {
      await renderWithSiteRouter(<UpcomingEvents />);
      expect(screen.getByTestId("upcoming-events-skeleton")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: /this weekend/i }));
      expect(navigate).toHaveBeenCalledWith({ to: "/", search: { scope: "weekend" }, resetScroll: false });
    } finally {
      request.loading = false;
    }
  });
  it("renders upcoming events section", async () => {
    await renderWithSiteRouter(<UpcomingEvents />);
    expect(screen.getByTestId("upcoming-events")).toBeInTheDocument();
    expect(screen.getAllByTestId("event-card-" + sample.event.slug)).toHaveLength(1);
  });

  it("renders a single mustard view-all calendar button with the current month", async () => {
    await renderWithSiteRouter(<UpcomingEvents />);
    const month = formatMonthLong(new Date());
    expect(screen.getAllByRole("link", { name: `View all events in ${month} →` })).toHaveLength(1);
  });
});

it("keeps the existing schedule and offers recovery when refreshing fails", async () => {
  request.failed = true;
  try {
    await renderWithSiteRouter(<UpcomingEvents />);
    expect(screen.getByTestId("event-card-" + sample.event.slug)).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/refresh/i);
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  } finally {
    request.failed = false;
  }
});
