import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { renderWithSiteRouter } from "@/tests/router-render";
import { getMockEventList } from "@/services/events.mock";
import { ExplorePage, EventViews } from "./Explore";
import { PlanSchedule } from "./PlanSchedule";
import { FollowVenue } from "./FollowVenue";
import { SeriesPage } from "@/pages/SeriesPage/SeriesPage";
import { VenuePage } from "@/pages/VenuePage/VenuePage";

const read = vi.hoisted(() => vi.fn());
vi.mock("./useCatalog", () => ({ useCatalog: read }));
vi.mock("@tanstack/react-query", async (original) => ({
  ...(await original<typeof import("@tanstack/react-query")>()),
  useQuery: read,
}));
afterEach(() => {
  read.mockReset();
  localStorage.clear();
});
const sample = getMockEventList()[0]!;
const item = {
  ...sample,
  event: {
    ...sample.event,
    status: "scheduled",
    category: "family",
    startTs: "2099-02-12T20:00:00Z",
  },
};
it("retains cached venue search during failed refresh", async () => {
  read.mockReturnValue({ data: [item], isError: true, refetch: vi.fn() });
  await renderWithSiteRouter(<ExplorePage venues />);
  expect(
    screen.getByTestId("venue-card-" + item.venue.slug),
  ).toBeInTheDocument();
  expect(screen.getByTestId("explore-retry")).toBeInTheDocument();
});
it("retains cached plans with retry", async () => {
  read.mockReturnValue({
    data: { items: [item] },
    isError: true,
    refetch: vi.fn(),
  });
  await renderWithSiteRouter(<PlanSchedule plan="family" />);
  expect(screen.getByTestId("plan-retry")).toBeInTheDocument();
  expect(
    screen.getByTestId("event-card-" + item.event.slug),
  ).toBeInTheDocument();
});
it.each([
  ["series", <SeriesPage />],
  ["venue", <VenuePage />],
] as const)("offers retry on %s outage", async (_, component) => {
  const refetch = vi.fn();
  read.mockReturnValue({ isError: true, refetch });
  await renderWithSiteRouter(component);
  fireEvent.click(screen.getByRole("button", { name: /retry/i }));
  expect(refetch).toHaveBeenCalled();
  expect(screen.queryByText("Venue not found.")).toBeNull();
});
it("does not replace unreadable follows when toggling a venue", async () => {
  localStorage.setItem("whatupfresno.following.v1", "[{}]");
  await renderWithSiteRouter(<FollowVenue venue={sample.venue} />);
  fireEvent.click(screen.getByTestId("follow-venue-toggle"));
  expect(localStorage.getItem("whatupfresno.following.v1")).toBe("[{}]");
  expect(screen.getByRole("alert")).toBeInTheDocument();
});
it("shows a replacement poster after an earlier URL failed", async () => {
  function Gallery() {
    const [url, setUrl] = useState("https://fixture.test/one.jpg");
    const entry = {
      ...sample,
      heroImage: { ...sample.heroImage!, cdnUrl: url },
    };
    return (
      <>
        <button onClick={() => setUrl("https://fixture.test/two.jpg")}>
          Replace
        </button>
        <EventViews items={[entry]} />
      </>
    );
  }
  await renderWithSiteRouter(<Gallery />);
  const photo = () =>
    screen.getByTestId("event-tile-" + sample.event.id).querySelector("img")!;
  fireEvent.error(photo());
  expect(photo()).not.toBeVisible();
  fireEvent.click(screen.getByText("Replace"));
  expect(photo()).toHaveAttribute("src", "https://fixture.test/two.jpg");
  expect(photo()).toBeVisible();
});
