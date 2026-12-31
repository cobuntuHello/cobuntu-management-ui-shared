"use client";

import { useCallback, useSyncExternalStore } from "react";

const PHONE = "(max-width: 639px)";

/** Phones get 44px tools under the text, computers 36px tools over it. */
export function usePhone(): boolean {
  const subscribe = useCallback((changed: () => void) => {
    const query = window.matchMedia?.(PHONE);
    query?.addEventListener?.("change", changed);
    return () => query?.removeEventListener?.("change", changed);
  }, []);
  return useSyncExternalStore(subscribe, () => !!window.matchMedia?.(PHONE)?.matches, () => false);
}

/**
 * How far up from the bottom of the page the on-screen keyboard reaches, in px.
 *
 * A phone keyboard covers the page instead of resizing it, so anything fixed to
 * the bottom ends up behind it. The visual viewport is what is left to look at.
 */
export function useKeyboardInset(active: boolean): number {
  const subscribe = useCallback((changed: () => void) => {
    const view = window.visualViewport;
    if (!active || !view) return () => {};
    view.addEventListener("resize", changed);
    view.addEventListener("scroll", changed);
    return () => { view.removeEventListener("resize", changed); view.removeEventListener("scroll", changed); };
  }, [active]);
  return useSyncExternalStore(subscribe, () => (active ? visibleGap() : 0), () => 0);
}

function visibleGap(): number {
  const view = window.visualViewport;
  return view ? Math.max(0, Math.round(window.innerHeight - view.offsetTop - view.height)) : 0;
}

/** The lowest y a person can see, in the coordinates of getBoundingClientRect. */
export const visibleBottom = () => window.innerHeight - visibleGap();
