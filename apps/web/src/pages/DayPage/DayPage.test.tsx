import { expect, it, vi } from "vitest";
import { renderWithSiteRouter } from "@/tests/router-render";
import { screen } from "@/tests/render";
import { DayPage } from "./DayPage";

const day = vi.hoisted(() => vi.fn());
vi.mock("@/features/day-schedule/useDayEvents", () => ({ useDayEvents: day }));
vi.mock("@/features/today-strip/useForwardDayEvents", () => ({
  useForwardDayEvents: () => ({ isError: true, refetch: vi.fn() })
}));

it("keeps unknown totals out of the day header, description and date strip", async () => {
  day.mockReturnValue({ isError: true, refetch: vi.fn() });
  await renderWithSiteRouter(<DayPage />);
  expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Retry loading dates" })).toBeInTheDocument();
  expect(screen.queryByTestId("day-event-count")).toBeNull();
  expect(screen.queryByTestId("forward-day-strip")).toBeNull();
  expect(document.querySelector('meta[name="description"]')?.getAttribute("content")).not.toMatch(/0 events/);
});

it("shows zero only when a day request actually succeeded", async () => {
  day.mockReturnValue({ data: { items: [] }, isError: false });
  await renderWithSiteRouter(<DayPage />);
  expect(screen.getByTestId("day-event-count")).toHaveTextContent("0 events");
});
