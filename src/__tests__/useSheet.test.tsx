import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { useSheet } from "../ui/useSheet";

/** jsdom has no Web Animations: each `animate` is recorded and finished by hand. */
type Fake = { el: Element; frames: Keyframe[]; onfinish: null | (() => void); cancel: () => void };
let played: Fake[] = [];
const panelMoves = () => played.filter((a) => (a.el as HTMLElement).dataset.testid === "panel");
const finish = () => act(() => { played.splice(0).forEach((a) => a.onfinish?.()); });
let reduced = false;
let phone = true;

beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    played = [];
    reduced = false;
    phone = true;
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduced-motion") ? reduced : phone }));
    (Element.prototype as unknown as { animate: unknown }).animate = function (this: Element, frames: Keyframe[]) {
        const a: Fake = { el: this, frames, onfinish: null, cancel: () => {} };
        played.push(a);
        return a;
    };
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, value: 600 });
});
afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    delete (Element.prototype as unknown as { animate?: unknown }).animate;
    delete (HTMLElement.prototype as unknown as { offsetHeight?: number }).offsetHeight;
});

function Sheet(props: { open: boolean; onClose: () => void; onClosed?: () => void; busy?: boolean; undocked?: "side"; canDismiss?: () => boolean; escape?: boolean }) {
    const s = useSheet(props);
    if (!s.mounted) return null;
    return (
        <div>
            <button data-testid="cancel" onClick={s.leave} />
            <div data-testid="scrim" ref={s.scrimRef} onClick={s.dismiss} />
            <div data-testid="panel" ref={s.panelRef}>
                <div data-testid="grip" />
                <div data-testid="list" style={{ overflowY: "auto" }}><p data-testid="row">row</p></div>
                <div data-testid="cropper" style={{ touchAction: "none" }} />
            </div>
        </div>
    );
}

/** A finger from (100, 100), one move per 16ms, then `rest` ms still before lifting. */
function pull(target: string, by: { x?: number; y: number }, { ms = 400, rest = 200 } = {}) {
    const el = screen.getByTestId(target);
    const at = (k: number) => ({ touches: [{ clientX: 100 + (by.x ?? 0) * k, clientY: 100 + by.y * k }] });
    fireEvent.touchStart(el, at(0));
    const steps = Math.max(1, Math.round(ms / 16));
    for (let i = 1; i <= steps; i++) { vi.advanceTimersByTime(16); fireEvent.touchMove(el, at(i / steps)); }
    vi.advanceTimersByTime(rest);
    fireEvent.touchEnd(el, { touches: [] });
}

function opened(extra: Partial<Parameters<typeof Sheet>[0]> = {}) {
    const onClose = vi.fn();
    const view = render(<Sheet open onClose={onClose} {...extra} />);
    finish();
    return { onClose, ...view };
}

describe("opening and closing", () => {
    it("slides up from below the screen", () => {
        render(<Sheet open onClose={() => {}} />);
        expect(panelMoves()[0].frames[0].transform).toBe("translateY(100%)");
    });

    it("slides away BEFORE telling the owner, and tells it once", () => {
        const { onClose } = opened();
        fireEvent.click(screen.getByTestId("scrim"));
        fireEvent.click(screen.getByTestId("scrim"));
        expect(onClose).not.toHaveBeenCalled();
        expect(panelMoves().at(-1)!.frames[1].transform).toBe("translateY(100%)");
        finish();
        act(() => { vi.advanceTimersByTime(1000); });
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("gives a sheet its owner renders conditionally an exit too", () => {
        function Owner() {
            const [on, setOn] = useState(true);
            return on ? <Sheet open onClose={() => setOn(false)} /> : null;
        }
        render(<Owner />);
        finish();
        fireEvent.click(screen.getByTestId("scrim"));
        expect(screen.getByTestId("panel")).toBeTruthy();
        finish();
        expect(screen.queryByTestId("panel")).toBeNull();
    });

    it("stays on screen while leaving when the owner closes it, then reports onClosed", () => {
        const onClosed = vi.fn();
        const { rerender, onClose } = opened({ onClosed });
        rerender(<Sheet open={false} onClose={onClose} onClosed={onClosed} />);
        expect(screen.getByTestId("panel")).toBeTruthy();
        expect(onClosed).not.toHaveBeenCalled();
        finish();
        expect(screen.queryByTestId("panel")).toBeNull();
        expect(onClosed).toHaveBeenCalledTimes(1);
        expect(onClose).not.toHaveBeenCalled();
    });

    it("comes back when the owner declines to close", () => {
        const { onClose } = opened();
        fireEvent.click(screen.getByTestId("scrim"));
        finish();
        expect(onClose).toHaveBeenCalledTimes(1);
        act(() => { vi.advanceTimersByTime(100); });
        expect(panelMoves().at(-1)!.frames[0].transform).toBe("translateY(100%)");
        finish();
        fireEvent.click(screen.getByTestId("scrim"));
        finish();
        expect(onClose).toHaveBeenCalledTimes(2);
    });

    it("closes on Escape, the top sheet only", () => {
        const under = vi.fn(), over = vi.fn();
        render(<Sheet open onClose={under} />);
        const top = render(<Sheet open onClose={over} />);
        finish();
        fireEvent.keyDown(document, { key: "Escape" });
        finish();
        expect(over).toHaveBeenCalledTimes(1);
        expect(under).not.toHaveBeenCalled();
        top.unmount();
    });

    it("locks the page's scroll while open and gives it back", () => {
        const before = document.body.getAttribute("style") ?? "";
        const { unmount } = opened();
        expect(document.body.getAttribute("style") ?? "").not.toBe(before);
        unmount();
        expect(document.body.getAttribute("style") ?? "").toBe(before);
    });

    it("asks canDismiss before an accidental close, never before a deliberate one", () => {
        const { onClose } = opened({ canDismiss: () => false });
        fireEvent.click(screen.getByTestId("scrim"));
        fireEvent.keyDown(window, { key: "Escape" });
        pull("grip", { y: 300 });
        expect(panelMoves().at(-1)!.frames[1].transform).toBe("translateY(0)");
        finish();
        expect(onClose).not.toHaveBeenCalled();
        fireEvent.click(screen.getByTestId("cancel"));
        finish();
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("leaves Escape to a window that handles it itself", () => {
        const { onClose } = opened({ escape: false });
        fireEvent.keyDown(window, { key: "Escape" });
        finish();
        expect(onClose).not.toHaveBeenCalled();
    });

    it("skips the motion for people who asked for less of it", () => {
        reduced = true;
        const { onClose } = opened();
        fireEvent.click(screen.getByTestId("scrim"));
        expect(played).toHaveLength(0);
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});

describe("pulling it down", () => {
    it("follows the finger and closes past the distance", () => {
        const { onClose } = opened();
        pull("grip", { y: 160 });
        expect(panelMoves().at(-1)!.frames[0].transform).toBe("translateY(160px)");
        finish();
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("closes on a short flick", () => {
        const { onClose } = opened();
        pull("grip", { y: 60 }, { ms: 48, rest: 0 });
        finish();
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("springs back from a short slow pull", () => {
        const { onClose } = opened();
        pull("grip", { y: 60 });
        expect(panelMoves().at(-1)!.frames.map((f) => f.transform)).toEqual(["translateY(60px)", "translateY(0)"]);
        finish();
        expect(onClose).not.toHaveBeenCalled();
    });

    it("works from the content while it is at its top, and leaves a scrolled list alone", () => {
        const { onClose } = opened();
        const list = screen.getByTestId("list");
        Object.defineProperty(list, "scrollHeight", { configurable: true, value: 900 });
        Object.defineProperty(list, "clientHeight", { configurable: true, value: 300 });
        list.scrollTop = 40;
        pull("row", { y: 200 });
        finish();
        expect(onClose).not.toHaveBeenCalled();
        list.scrollTop = 0;
        pull("row", { y: 200 });
        finish();
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it.each([
        ["sideways", "grip", { x: 200, y: 40 }],
        ["upwards", "grip", { y: -200 }],
        ["on something with its own gesture", "cropper", { y: 200 }],
    ])("ignores a pull %s", (_, target, by) => {
        const { onClose } = opened();
        pull(target, by);
        finish();
        expect(onClose).not.toHaveBeenCalled();
    });

    it("does nothing while busy, nor does a tap outside or Escape", () => {
        const { onClose } = opened({ busy: true });
        pull("grip", { y: 300 });
        fireEvent.click(screen.getByTestId("scrim"));
        fireEvent.keyDown(document, { key: "Escape" });
        finish();
        expect(onClose).not.toHaveBeenCalled();
    });

    it("is for docked sheets: a centred desktop window fades and cannot be dragged", () => {
        phone = false;
        const { onClose } = opened();
        pull("grip", { y: 300 });
        expect(onClose).not.toHaveBeenCalled();
        fireEvent.click(screen.getByTestId("scrim"));
        expect(panelMoves().at(-1)!.frames[1]).toEqual({ opacity: 0 });
    });

    it("slides a side panel out to the right where it is not docked", () => {
        phone = false;
        opened({ undocked: "side" });
        fireEvent.click(screen.getByTestId("scrim"));
        expect(panelMoves().at(-1)!.frames[1]).toEqual({ transform: "translateX(100%)" });
    });
});
