/**
 * Every window looks the same at its edges: the icon well, title and line in
 * the header with the X chip at the top right, and a footer of right-aligned
 * buttons where the secondary (Cancel / Close) is a MUTED FILL, never a ghost
 * word, and the primary is the brand colour. These guards keep a window from
 * drifting back to its own buttons or hiding its X.
 */
import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen, fireEvent } from "@testing-library/react";
import {
  ModalCloseButton,
  MODAL_BUTTON_PRIMARY,
  MODAL_BUTTON_SECONDARY,
  MODAL_BUTTON_SECONDARY_STYLE,
} from "../ui/ModalShell";

const src = (p: string) => readFileSync(join(__dirname, "..", p), "utf8");

describe("the footer buttons", () => {
  it("make the secondary a muted fill, not a ghost", () => {
    expect(MODAL_BUTTON_SECONDARY).toContain("h-10");
    expect(MODAL_BUTTON_SECONDARY).not.toContain("bg-transparent");
    expect(String(MODAL_BUTTON_SECONDARY_STYLE.background)).toContain("7%");
  });

  it("keep both buttons the same height, never stretched", () => {
    expect(MODAL_BUTTON_PRIMARY).toContain("h-10");
    for (const c of [MODAL_BUTTON_PRIMARY, MODAL_BUTTON_SECONDARY]) {
      expect(c).not.toContain("w-full");
      expect(c).not.toContain("flex-1");
    }
  });
});

describe("the X", () => {
  it("is a labelled button that closes", () => {
    const onClose = vi.fn();
    render(<ModalCloseButton onClose={onClose} label="Close" />);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("is not hidden on any window in this package", () => {
    for (const f of ["discountCodes/DiscountCodesSection.tsx", "media/MediaManager.tsx"]) {
      expect(src(f)).not.toContain("hideCloseButton");
    }
    expect(src("ui/ActionModalShell.tsx")).toContain("<ModalCloseButton");
    expect(src("editor/DescriptionDialog.tsx")).toContain("<ModalCloseButton");
    expect(src("donations/DonationsField.tsx")).toContain("<ModalCloseButton");
  });
});

describe("the windows use the shared buttons", () => {
  const files = [
    "discountCodes/DiscountCodesSection.tsx",
    "media/MediaManager.tsx",
    "listings/RefundPolicyField.tsx",
    "listings/ValueLinesModal.tsx",
    "ui/ConfirmLeaveModal.tsx",
    "ui/DiscardPrompt.tsx",
    "ui/PersonPickerModal.tsx",
    "editor/DescriptionDialog.tsx",
    "donations/DonationsField.tsx",
  ];
  it.each(files)("%s", (f) => {
    expect(src(f)).toContain("MODAL_BUTTON_SECONDARY");
  });

  it("the new-code window's buttons no longer stretch a third and two thirds", () => {
    expect(src("discountCodes/DiscountCodesSection.tsx")).not.toContain("flex-[2]");
  });

  it("the code window keeps every button on the right: Pause and Archive beside Close", () => {
    const s = src("discountCodes/DiscountCodesSection.tsx");
    expect(s).toContain('<div className="flex flex-wrap items-center justify-end gap-2">');
    expect(s).not.toContain('<span className="flex-1" />');
  });
});

describe("Add people", () => {
  const picker = src("ui/PersonPickerModal.tsx");
  it("has no full-bleed rules between its parts", () => {
    expect(picker).not.toContain("border-b border-zinc-100");
    expect(picker).not.toContain("border-t border-zinc-100");
  });
  it("frames the search as a field with Import CSV beside it", () => {
    expect(picker).toContain("flex h-10 min-w-0 flex-1 items-center gap-2.5 rounded-[10px] bg-zinc-100");
    expect(picker.indexOf("{emails.importCsv}")).toBeGreaterThan(picker.indexOf("placeholder={copy.searchPlaceholder}"));
  });
  it("sits at a window's width, not 720px", () => {
    expect(src("ui/ActionModalShell.tsx")).toContain("sm:w-[560px]");
  });
});
