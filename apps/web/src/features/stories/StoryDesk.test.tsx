import { afterEach, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithSiteRouter } from "@/tests/router-render";
import StoryDesk from "./StoryDesk";
import { fromStory } from "./desk";
import { issue } from "./issues";
import { loadWorkspace } from "./workspace";

const key = "wuf-story-desk-v1";
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
  loadWorkspace(true);
});
const title = () => screen.getByTestId("story-desk-title");
const edit = (value: string) =>
  fireEvent.change(title(), { target: { value } });
it("keeps failed changes through switching attempts and remount, then retries", async () => {
  const first = await renderWithSiteRouter(<StoryDesk />);
  const original = Storage.prototype.setItem;
  const writer = vi
    .spyOn(Storage.prototype, "setItem")
    .mockImplementation(function (this: Storage, k, v) {
      if (k === key) throw new Error("Full");
      original.call(this, k, v);
    });
  edit("My draft");
  fireEvent.click(screen.getAllByTestId("story-desk-choose")[1]!);
  expect(title()).toHaveValue("My draft");
  first.unmount();
  await renderWithSiteRouter(<StoryDesk />);
  expect(title()).toHaveValue("My draft");
  writer.mockRestore();
  fireEvent.click(screen.getByTestId("story-desk-retry"));
  expect(localStorage.getItem(key)).toContain("My draft");
});
it("preserves another writer and resets only on explicit discard", async () => {
  await renderWithSiteRouter(<StoryDesk />);
  const other = JSON.stringify([
    { ...fromStory(issue[0]!), title: "Other tab" },
  ]);
  localStorage.setItem(key, other);
  edit("Local draft");
  expect(localStorage.getItem(key)).toBe(other);
  expect(title()).toHaveValue("Local draft");
  fireEvent.click(screen.getByTestId("story-desk-discard"));
  expect(title()).toHaveValue("Other tab");
});
it("refuses to overwrite malformed stored drafts", async () => {
  localStorage.setItem(key, "[{}]");
  await renderWithSiteRouter(<StoryDesk />);
  expect(screen.getByRole("alert")).toHaveTextContent(/read/i);
  expect(screen.queryByTestId("story-desk-title")).toBeNull();
  expect(localStorage.getItem(key)).toBe("[{}]");
});
it("describes private backup fields before downloading", async () => {
  await renderWithSiteRouter(<StoryDesk />);
  expect(screen.getByTestId("story-desk-export")).toHaveAccessibleDescription(
    /all pitches.*shot lists/i,
  );
});

function reloadBlocked() {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

it.each(["retry", "discard"])(
  "protects a memory-only draft across routes until %s succeeds",
  async (action) => {
    const first = await renderWithSiteRouter(<StoryDesk />);
    const initial = (title() as HTMLInputElement).value;
    for (const name of ["localStorage", "sessionStorage"] as const) {
      const storage = window[name];
      vi.stubGlobal(name, {
        getItem: storage.getItem.bind(storage),
        removeItem: storage.removeItem.bind(storage),
        setItem(k: string, v: string) {
          if (k === key || k === key + "-recovery")
            throw new DOMException("Storage full", "QuotaExceededError");
          storage.setItem(k, v);
        },
      });
    }
    const added = vi.spyOn(window, "addEventListener");
    const removed = vi.spyOn(window, "removeEventListener");
    const registrations = () =>
      added.mock.calls.filter(([type]) => type === "beforeunload");
    expect(reloadBlocked()).toBe(false);
    edit("First edit");
    edit("Second edit");
    expect(reloadBlocked()).toBe(true);
    first.unmount();
    expect(reloadBlocked()).toBe(true);

    const back = await renderWithSiteRouter(<StoryDesk />);
    expect(title()).toHaveValue("Second edit");
    fireEvent.click(screen.getByTestId("story-desk-retry"));
    expect(reloadBlocked()).toBe(true);
    expect(registrations()).toHaveLength(1);
    vi.unstubAllGlobals();
    fireEvent.click(screen.getByTestId("story-desk-" + action));
    expect(title()).toHaveValue(action === "retry" ? "Second edit" : initial);
    expect(reloadBlocked()).toBe(false);
    expect(
      removed.mock.calls.filter(([type]) => type === "beforeunload"),
    ).toEqual([["beforeunload", registrations()[0]![1]]]);
    back.unmount();
    expect(reloadBlocked()).toBe(false);
  },
);

it("keeps the warning for a recovered session draft when discard fails", async () => {
  sessionStorage.setItem(
    key + "-recovery",
    JSON.stringify({
      rows: [{ ...fromStory(issue[0]!), title: "Recovered" }],
      active: 0,
      problem: "unavailable",
      base: null,
    }),
  );
  localStorage.setItem(key, "{");
  const first = await renderWithSiteRouter(<StoryDesk />);
  fireEvent.click(screen.getByTestId("story-desk-discard"));
  expect(title()).toHaveValue("Recovered");
  first.unmount();
  expect(reloadBlocked()).toBe(true);

  localStorage.removeItem(key);
  await renderWithSiteRouter(<StoryDesk />);
  fireEvent.click(screen.getByTestId("story-desk-discard"));
  expect(reloadBlocked()).toBe(false);
  expect(sessionStorage.getItem(key + "-recovery")).toBeNull();
});
