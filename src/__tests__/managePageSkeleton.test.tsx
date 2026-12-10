/**
 * The /manage page loads behind a skeleton in its own shape, not a spinner
 * (Dec 2026, the approved board "Manage page loading skeleton").
 */
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { ManagePageSkeleton } from "../manage/ManagePageSkeleton";

afterEach(cleanup);

describe("ManagePageSkeleton", () => {
  it("is one busy status for a screen reader, its bones hidden", () => {
    render(<ManagePageSkeleton kind="event" label="A carregar" />);
    const root = screen.getByRole("status", { name: "A carregar" });
    expect(root.getAttribute("aria-busy")).toBe("true");
    expect(root.querySelector("[aria-hidden='true']")).not.toBeNull();
    expect(root.querySelector("svg")).toBeNull();
  });

  it("an event: four facts and five figure cards", () => {
    render(<ManagePageSkeleton kind="event" />);
    expect(screen.getByTestId("manage-skeleton-facts").children).toHaveLength(4);
    expect(screen.getByTestId("manage-skeleton-kpis").children).toHaveLength(5);
  });

  it("a product or a course: owner and state, four figure cards", () => {
    for (const kind of ["product", "course"] as const) {
      const { unmount } = render(<ManagePageSkeleton kind={kind} />);
      expect(screen.getByTestId("manage-skeleton-facts").children).toHaveLength(2);
      expect(screen.getByTestId("manage-skeleton-kpis").children).toHaveLength(4);
      unmount();
    }
  });

  it("draws the badge two rows tall from 768px and stops shimmering for reduced motion", () => {
    const { container } = render(<ManagePageSkeleton kind="course" />);
    const css = container.querySelector("style")!.textContent!;
    expect(css).toMatch(/@media \(min-width:768px\)\{[\s\S]*?\.cbtm-sk-badge\{width:120px;height:120px/);
    expect(css).toMatch(/prefers-reduced-motion:reduce\)\{\.cbtm-sk-b\{animation:none/);
  });
});
