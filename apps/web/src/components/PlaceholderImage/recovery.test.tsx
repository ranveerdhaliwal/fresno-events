import { it, expect } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PlaceholderImage } from "./PlaceholderImage";
it("replaces a failed photo and displays a different URL after navigation", () => {
  const props = {
    paletteKey: "festival" as const,
    alt: "Show",
    label: "Festival",
  };
  const { rerender } = render(
    <PlaceholderImage {...props} imageUrl="/missing.webp" />,
  );
  fireEvent.error(screen.getByRole("img"));
  expect(screen.getByText("Festival")).toBeInTheDocument();
  rerender(<PlaceholderImage {...props} imageUrl="/good.webp" />);
  expect(screen.getByRole("img")).toHaveAttribute("src", "/good.webp");
});
