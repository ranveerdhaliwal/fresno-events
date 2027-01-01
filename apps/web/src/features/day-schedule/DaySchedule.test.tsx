import { describe, expect, it, vi } from "vitest";

import { renderWithSiteRouter } from "@/tests/router-render";
import { screen } from "@/tests/render";

import { DaySchedule } from "./DaySchedule";

const { read } = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("./useDayEvents", () => ({ useDayEvents: read }));

describe("DaySchedule", () => {
  it("renders schedule sections", async () => {
    read.mockReturnValue({ data: { items: [] }, isLoading: false });
    await renderWithSiteRouter(<DaySchedule isoDate="2026-06-10" onNavigateEvent={() => undefined} />);
    expect(screen.getByTestId("day-schedule")).toBeInTheDocument();
    expect(screen.getByText("MORNING")).toBeInTheDocument();
    expect(screen.queryByText("LIVE OR ONGOING")).not.toBeInTheDocument();
  });
});

it("offers retry instead of an empty schedule after an outage", async () => {
  const retry = vi.fn();
  read.mockReturnValue({ isError: true, refetch: retry });
  await renderWithSiteRouter(<DaySchedule isoDate="2026-06-10" onNavigateEvent={() => undefined} />);
  expect(screen.getByRole("alert")).toHaveTextContent(/schedule/i);
  expect(screen.queryByText(/No events in this block/)).toBeNull();
  screen.getByRole("button", { name: "Retry" }).click();
  expect(retry).toHaveBeenCalledOnce();
});

it("does not claim a failed refresh of cached empty data is still empty", async () => {
  read.mockReturnValue({ isError: true, refetch: vi.fn(), data: { items: [] } });
  await renderWithSiteRouter(<DaySchedule isoDate="2026-06-10" onNavigateEvent={() => undefined} />);
  expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  expect(screen.queryByText(/No events in this block/)).toBeNull();
});
