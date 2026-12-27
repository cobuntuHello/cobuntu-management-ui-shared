"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useScrollLock } from "./useScrollLock";

/**
 * How every bottom sheet in the app moves: slides up, follows the thumb, slides
 * away. One hook, because each sheet used to draw a drag handle by hand and most
 * of them never wired it to anything.
 *
 * ── Closing ─────────────────────────────────────────────────────────────────
 *
 * `dismiss` plays the exit FIRST and calls `onClose` after it. Many callers
 * render `{thing && <Sheet onClose={() => setThing(null)} />}`, so the sheet is
 * unmounted the moment `onClose` runs and an exit started afterwards is never
 * seen. When the owner closes it instead (`open` goes false), the sheet stays
 * `mounted` until the exit has played.
 *
 * An `onClose` that declines (an "unsaved changes?" question) gets its sheet
 * back: if `open` is still true a moment later, it slides in again.
 *
 * ── Dragging ────────────────────────────────────────────────────────────────
 *
 * The whole panel is the grip, since a 4px bar is not something a thumb can hit.
 * A pull only becomes a drag when it goes down and nothing under the finger has
 * been scrolled, so lists scroll as before and pull the sheet once at their top.
 * Anything with `touch-action: none` (croppers, sortable handles) or
 * `data-sheet-drag="off"` keeps its own gesture.
 *
 * Release closes by DISTANCE OR SPEED: a short flick is how most people do it.
 *
 * ── Why the DOM directly ────────────────────────────────────────────────────
 *
 * A drag through React state re-renders the sheet's whole content every frame.
 * Without `Element.animate` (tests) or with reduced motion, everything is
 * immediate.
 */
const PHONE = "(max-width: 639px)";
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const ENTER_MS = 340;
const EXIT_MS = 240;
const FADE_MS = 150;
/** Close after this much of the panel, or this many px, whichever is less. */
const DISMISS_RATIO = 0.3;
const DISMISS_PX = 110;
/** Or this fast, in px per ms, over the last FLICK_MS before letting go. */
const DISMISS_VELOCITY = 0.4;
const FLICK_MS = 100;

const matches = (query: string) =>
    typeof window !== "undefined" && typeof window.matchMedia === "function" && !!window.matchMedia(query)?.matches;

/** Open sheets, the top one last. Only the top one answers Escape. */
const stack: symbol[] = [];

interface Options {
    open: boolean;
    onClose: () => void;
    /** After the exit has fully played. */
    onClosed?: () => void;
    /** Refuse every dismissal, for while closing would abandon something. */
    busy?: boolean;
    /** When the panel sits on the bottom edge. Elsewhere it fades and cannot be dragged. */
    docked?: "phone" | "below-md" | "always";
    /** How it moves where it is not docked: a centred window, or a panel from the right edge. */
    undocked?: "fade" | "side";
    /**
     * Asked before a dismissal that could be accidental (outside tap, drag, Escape,
     * `dismiss`). Answer false to stay, say because something typed would be lost.
     */
    canDismiss?: () => boolean;
    /** False when the window handles Escape itself. */
    escape?: boolean;
}

/** Would a downward pull starting here belong to something other than the sheet? */
function belongsToContent(target: EventTarget | null, panel: HTMLElement): boolean {
    for (let el = target instanceof Element ? target : null; el; el = el.parentElement) {
        if (el.getAttribute("data-sheet-drag") === "off") return true;
        if (el instanceof HTMLInputElement && el.type === "range") return true;
        // A caret being placed or a selection being stretched.
        if (el === document.activeElement && el.matches("input, textarea, [contenteditable=true]")) return true;
        const css = getComputedStyle(el);
        if (css.touchAction === "none") return true;
        if (el.scrollTop > 0 && el.scrollHeight > el.clientHeight && /auto|scroll/.test(css.overflowY)) return true;
        if (el === panel) return false;
    }
    return false;
}

export function useSheet({ open, onClose, onClosed, busy = false, docked = "phone", undocked = "fade", canDismiss, escape = true }: Options) {
    /** "left" is gone from view by `dismiss`, waiting for the owner to say so too. */
    const [phase, setPhase] = useState<"closed" | "open" | "leaving" | "left">(open ? "open" : "closed");
    if (open && (phase === "closed" || phase === "leaving")) setPhase("open");
    if (!open && phase === "open") setPhase("leaving");
    if (!open && phase === "left") setPhase("closed");

    const panel = useRef<HTMLElement | null>(null);
    const scrim = useRef<HTMLElement | null>(null);
    const running = useRef<Animation[]>([]);
    const offset = useRef(0);
    const going = useRef(false);
    const latest = useRef({ onClose, onClosed, busy, open, canDismiss });
    useLayoutEffect(() => { latest.current = { onClose, onClosed, busy, open, canDismiss }; });

    const isDocked = useCallback(
        () => docked === "always" || matches(docked === "below-md" ? "(max-width: 767px)" : PHONE),
        [docked],
    );

    const place = useCallback((y: number) => {
        offset.current = y;
        const el = panel.current;
        if (el) el.style.transform = y ? `translateY(${y}px)` : "";
        if (scrim.current) scrim.current.style.opacity = y && el ? String(1 - Math.min(1, y / el.offsetHeight)) : "";
    }, []);

    /** Move between where the panel is and `to`. `done` always runs, once. */
    const play = useCallback((to: "in" | "out" | "back", done?: () => void) => {
        const el = panel.current;
        if (!el || typeof el.animate !== "function" || matches("(prefers-reduced-motion: reduce)")) {
            if (to !== "out") place(0);
            done?.();
            return;
        }
        const down = isDocked();
        const at = offset.current;
        const side = !down && undocked === "side";
        const away = down ? { transform: "translateY(100%)" } : side ? { transform: "translateX(100%)" } : { opacity: 0 };
        const here = down ? { transform: `translateY(${at}px)` } : side ? { transform: "translateX(0)" } : { opacity: 1 };
        const dim = scrim.current?.style.opacity || 1;
        const timing: KeyframeAnimationOptions = {
            duration: !down && !side ? FADE_MS : to === "out" ? EXIT_MS : ENTER_MS,
            easing: EASE,
            fill: to === "out" ? "forwards" : "none",
        };
        running.current.forEach((a) => a.cancel());
        if (to !== "out") place(0);
        const rest = down ? { transform: "translateY(0)" } : side ? { transform: "translateX(0)" } : { opacity: 1 };
        const main = el.animate(to === "in" ? [away, rest] : to === "out" ? [here, away] : [here, rest], timing);
        running.current = [main];
        if (scrim.current) {
            running.current.push(scrim.current.animate(
                to === "in" ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: dim }, { opacity: to === "out" ? 0 : 1 }], timing));
        }
        if (!done) return;
        let ended = false;
        const end = () => { if (!ended) { ended = true; done(); } };
        main.onfinish = end;
        // A throttled tab may never report the finish, and a sheet must not get stuck.
        setTimeout(end, Number(timing.duration) + 120);
    }, [isDocked, place, undocked]);

    /** Close without asking `canDismiss`: a deliberate Cancel or X. */
    const leave = useCallback(() => {
        const { busy: held, onClose: close } = latest.current;
        if (held || going.current) return;
        const el = panel.current;
        if (!el || typeof el.animate !== "function") { close(); return; }
        going.current = true;
        play("out", () => { setPhase("left"); latest.current.onClose(); });
    }, [play]);

    const dismiss = useCallback(() => {
        if (latest.current.busy || going.current) return;
        if (latest.current.canDismiss?.() === false) {
            if (offset.current) play("back");
            return;
        }
        leave();
    }, [leave, play]);

    const was = useRef<typeof phase>("closed");
    useLayoutEffect(() => {
        const before = was.current;
        was.current = phase;
        if (phase === "open") {
            going.current = false;
            play("in");
        } else if (phase === "leaving") {
            going.current = true;
            play("out", () => setPhase((p) => (p === "leaving" ? "closed" : p)));
        } else if (phase === "left") {
            // Still open after being told to close: the owner declined.
            const id = setTimeout(() => { if (latest.current.open) setPhase("open"); }, 60);
            return () => clearTimeout(id);
        } else if (before !== "closed") {
            offset.current = 0;
            running.current = [];
            latest.current.onClosed?.();
        }
    }, [phase, play]);

    useScrollLock(open);

    // Escape and the page's scroll follow `open`, not `mounted`: a window opened
    // by this sheet's own button must not inherit a lock that is about to end.
    useEffect(() => {
        if (!open) return;
        const id = Symbol();
        stack.push(id);
        const onKey = (e: KeyboardEvent) => {
            // A picker inside the sheet that used this Escape says so with preventDefault.
            if (escape && e.key === "Escape" && !e.defaultPrevented && stack[stack.length - 1] === id) dismiss();
        };
        window.addEventListener("keydown", onKey);
        return () => {
            window.removeEventListener("keydown", onKey);
            stack.splice(stack.indexOf(id), 1);
        };
    }, [open, dismiss, escape]);

    const panelRef = useCallback((el: HTMLElement | null) => {
        panel.current = el;
        if (!el) return;
        let from: { x: number; y: number } | null = null;
        let dragging = false;
        let trail: { y: number; t: number }[] = [];

        const begin = (x: number, y: number, target: EventTarget | null) => {
            from = null;
            dragging = false;
            if (latest.current.busy || going.current || !isDocked() || belongsToContent(target, el)) return;
            from = { x, y };
            trail = [{ y, t: performance.now() }];
        };
        /** True while the sheet owns the gesture. */
        const move = (x: number, y: number) => {
            if (!from) return false;
            const dx = x - from.x, dy = y - from.y;
            if (!dragging) {
                if (Math.abs(dx) < 3 && Math.abs(dy) < 3) return false;
                if (dy <= 0 || Math.abs(dx) > dy) { from = null; return false; }
                dragging = true;
                running.current.forEach((a) => a.cancel());
            }
            trail.push({ y, t: performance.now() });
            place(Math.max(0, dy));
            return true;
        };
        const end = () => {
            const mine = dragging;
            from = null;
            dragging = false;
            if (!mine) return false;
            // Over a window, since two moves can share a timestamp, and up to NOW, so a
            // finger that stopped before lifting is not flicking.
            const now = performance.now();
            const recent = trail.filter((p) => now - p.t <= FLICK_MS);
            const speed = recent.length ? (recent[recent.length - 1].y - recent[0].y) / Math.max(1, now - recent[0].t) : 0;
            const flick = speed > DISMISS_VELOCITY && offset.current > 12;
            if (flick || offset.current > Math.min(DISMISS_PX, el.offsetHeight * DISMISS_RATIO)) dismiss();
            else play("back");
            return true;
        };

        const touchStart = (e: TouchEvent) => {
            if (e.touches.length > 1) { if (end()) return; from = null; return; }
            begin(e.touches[0].clientX, e.touches[0].clientY, e.target);
        };
        const touchMove = (e: TouchEvent) => {
            if (move(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault();
        };
        // Prevented after a drag, so letting go over a button does not press it.
        const touchEnd = (e: TouchEvent) => { if (end() && e.cancelable) e.preventDefault(); };

        // A narrow desktop window has a sheet and no touch: the mouse gets the top edge.
        const mouseDown = (e: MouseEvent) => {
            if (e.button !== 0 || e.clientY - el.getBoundingClientRect().top > 44) return;
            if (e.target instanceof Element && e.target.closest("button, a, input")) return;
            begin(e.clientX, e.clientY, e.target);
            if (!from) return;
            e.preventDefault();
            const mouseMove = (m: MouseEvent) => { move(m.clientX, m.clientY); };
            const mouseUp = () => {
                window.removeEventListener("mousemove", mouseMove);
                window.removeEventListener("mouseup", mouseUp);
                if (!end()) return;
                // The browser still sends a click after a drag, and a tap on the grip may mean "close".
                const swallow = (c: MouseEvent) => { c.stopPropagation(); c.preventDefault(); };
                window.addEventListener("click", swallow, { capture: true, once: true });
                setTimeout(() => window.removeEventListener("click", swallow, true), 0);
            };
            window.addEventListener("mousemove", mouseMove);
            window.addEventListener("mouseup", mouseUp);
        };

        // Not React's handlers: those are passive for touchmove and cannot stop the page scrolling.
        el.addEventListener("touchstart", touchStart, { passive: true });
        el.addEventListener("touchmove", touchMove, { passive: false });
        el.addEventListener("touchend", touchEnd);
        el.addEventListener("touchcancel", touchEnd);
        el.addEventListener("mousedown", mouseDown);
        return () => {
            el.removeEventListener("touchstart", touchStart);
            el.removeEventListener("touchmove", touchMove);
            el.removeEventListener("touchend", touchEnd);
            el.removeEventListener("touchcancel", touchEnd);
            el.removeEventListener("mousedown", mouseDown);
            if (panel.current === el) panel.current = null;
        };
    }, [dismiss, isDocked, place, play]);

    const scrimRef = useCallback((el: HTMLElement | null) => { scrim.current = el; }, []);

    return { mounted: phase !== "closed", panelRef, scrimRef, dismiss, leave };
}
