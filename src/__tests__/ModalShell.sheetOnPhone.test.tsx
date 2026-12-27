import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ModalShell } from "../ui/ModalShell";

/*
 * `sheetOnPhone` turns the window into a bottom drawer under 640px (the image
 * crop window uses it). It is off by default: the 49 other dialogs must keep
 * the centered, padded, fully rounded look they have always had.
 */
const open = (props: Partial<React.ComponentProps<typeof ModalShell>> = {}) =>
  render(
    <ModalShell onClose={() => {}} title="T" footer={<span>footer</span>} {...props}>
      body
    </ModalShell>,
  );

describe("ModalShell sheetOnPhone", () => {
  it("is the centered window it always was by default", () => {
    open();
    const backdrop = screen.getByTestId("modal-backdrop");
    expect(backdrop.className).toContain("items-center");
    expect(backdrop.className).toContain("p-4");
    expect(backdrop.className).not.toContain("items-end");
    expect(screen.getByRole("dialog").className).toContain("rounded-xl");
    expect(screen.getByRole("dialog").className).not.toContain("rounded-t-2xl");
  });

  it("rises from the bottom edge on a phone and centers from 640px up", () => {
    open({ sheetOnPhone: true, width: "w-full sm:w-[640px]" });
    const backdrop = screen.getByTestId("modal-backdrop");
    expect(backdrop.className).toContain("items-end");
    expect(backdrop.className).toContain("sm:items-center");
    expect(backdrop.className).toContain("p-0");
    expect(backdrop.className).toContain("sm:p-4");
    const dialog = screen.getByRole("dialog");
    expect(dialog.className).toContain("rounded-t-2xl");
    expect(dialog.className).toContain("sm:rounded-xl");
    expect(dialog.className).toContain("w-full");
    // Square corners on the screen's bottom edge, and clear of the home indicator.
    const footer = screen.getByText("footer").parentElement as HTMLElement;
    expect(footer.className).toContain("sm:rounded-b-xl");
    expect(footer.className).toContain("safe-area-inset-bottom");
    expect(footer.className).not.toMatch(/(^|\s)rounded-b-xl/);
  });
});
