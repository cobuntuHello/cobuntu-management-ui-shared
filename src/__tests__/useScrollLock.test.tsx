import * as React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { useScrollLock, scrollLockCount, ModalShell, ROW_TINT, WHOLE_ROW_TONES, lightLook } from "../index";

function Lock({ on = true, container }: { on?: boolean; container?: React.RefObject<HTMLElement | null> }) {
  useScrollLock(on, container ? { container } : undefined);
  return null;
}

beforeEach(() => {
  document.body.removeAttribute("style");
  document.documentElement.removeAttribute("style");
  Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
});

describe("useScrollLock", () => {
  it("pins the body at the current offset (iOS) and restores the scroll position on unlock", () => {
    Object.defineProperty(window, "scrollY", { configurable: true, value: 420 });
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    document.body.style.overflow = "auto";
    const { unmount } = render(<Lock />);
    expect(document.body.style.position).toBe("fixed");
    expect(document.body.style.top).toBe("-420px");
    expect(document.body.style.overflow).toBe("hidden");
    expect(document.body.style.overscrollBehavior).toBe("none");
    expect(document.documentElement.style.overscrollBehavior).toBe("none");
    unmount();
    expect(document.body.style.position).toBe("");
    expect(document.body.style.top).toBe("");
    expect(document.body.style.overflow).toBe("auto");
    expect(document.documentElement.style.overscrollBehavior).toBe("");
    expect(scrollTo).toHaveBeenCalledWith(0, 420);
    scrollTo.mockRestore();
  });

  it("is ref-counted: nested popups keep the page locked until the LAST one closes, in any order", () => {
    const a = render(<Lock />);
    const b = render(<Lock />);
    const c = render(<Lock />);
    expect(scrollLockCount()).toBe(3);
    b.unmount(); // closed out of order
    expect(scrollLockCount()).toBe(2);
    expect(document.body.style.position).toBe("fixed");
    a.unmount();
    expect(document.body.style.position).toBe("fixed");
    c.unmount();
    expect(scrollLockCount()).toBe(0);
    expect(document.body.style.position).toBe("");
  });

  it("does nothing while inactive, and unlocks when it turns inactive", () => {
    const { rerender, unmount } = render(<Lock on={false} />);
    expect(scrollLockCount()).toBe(0);
    rerender(<Lock on />);
    expect(scrollLockCount()).toBe(1);
    rerender(<Lock on={false} />);
    expect(scrollLockCount()).toBe(0);
    expect(document.body.style.overflow).toBe("");
    unmount();
  });

  it("locks a given scroll container too, ref-counted per element", () => {
    const pane = document.createElement("div");
    pane.style.overflow = "auto";
    document.body.appendChild(pane);
    const ref = { current: pane };
    const a = render(<Lock container={ref} />);
    const b = render(<Lock container={ref} />);
    expect(pane.style.overflow).toBe("hidden");
    expect(pane.style.overscrollBehavior).toBe("contain");
    a.unmount();
    expect(pane.style.overflow).toBe("hidden");
    b.unmount();
    expect(pane.style.overflow).toBe("auto");
    pane.remove();
  });

  it("ModalShell (every wizard window) locks the page while open", () => {
    const { rerender, unmount } = render(<ModalShell open onClose={() => {}}>x</ModalShell>);
    expect(scrollLockCount()).toBe(1);
    rerender(<ModalShell open={false} onClose={() => {}}>x</ModalShell>);
    expect(scrollLockCount()).toBe(0);
    unmount();
  });
});

describe("WHOLE_ROW_TONES", () => {
  it("gives every whole-item row the same neutral icon well, and ROW_TINT exposes them by the same names", () => {
    const well = { bg: "rgba(21,21,21,.06)", fg: "rgba(21,21,21,.64)" };
    // As a light community reads them: the ink is a name with this value as its fallback (ENG-006).
    const light = Object.fromEntries(Object.entries(WHOLE_ROW_TONES).map(([k, t]) => [k, { bg: lightLook(t.bg), fg: lightLook(t.fg) }]));
    expect(light).toEqual({
      capacity: well,
      form: well,
      memberPrices: well,
      approval: well,
      included: well,
      donations: well,
    });
    for (const [k, t] of Object.entries(WHOLE_ROW_TONES)) {
      expect(ROW_TINT[k as keyof typeof ROW_TINT]).toEqual({ background: t.bg, color: t.fg });
    }
  });
});
