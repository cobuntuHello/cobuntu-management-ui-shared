"use client";

import * as React from "react";

/**
 * Keeps the page behind a popup, sheet or drawer from scrolling while it is open.
 *
 * ── Why not just `body.style.overflow = "hidden"` ───────────────────────────
 *
 * That is what every popup here used to do, each on its own, and it fails in
 * two ways:
 *
 *   1. iOS Safari ignores overflow:hidden on body for touch scrolling, so on a
 *      phone the page kept scrolling under every wizard popup. The fix that
 *      holds there is to pin the body with position:fixed at the current
 *      offset (top: -scrollY) and put the scroll position back on unlock;
 *      overscroll-behavior stops the rubber-band chaining through to it.
 *   2. Each popup saved "the previous overflow" and restored it on close. With
 *      two popups open (a window and a confirm over it) closing them out of
 *      order restored a stale value: the page either stayed locked after
 *      everything closed or unlocked while a popup was still up. One ref count
 *      for the whole page fixes that: the first lock pins, the last unlock
 *      restores, everything in between only counts.
 *
 * The count lives on `globalThis`, not in this module, because an app can end
 * up with two copies of this package (one nested under another package's
 * node_modules). Two module-level counters would each think they were first,
 * and the second would save the already-pinned body as "the original".
 *
 * ── Apps that scroll a container, not the body ──────────────────────────────
 *
 * Some layouts scroll an inner element (a main pane with overflow:auto) and the
 * body never moves. Pinning the body does nothing there, so `container` locks
 * that element too, ref-counted per element in the same way.
 */

type SavedStyles = Record<string, string>;

interface BodyLock {
  count: number;
  scrollY: number;
  body: SavedStyles;
  html: SavedStyles;
}

interface ContainerLock {
  count: number;
  saved: SavedStyles;
}

interface LockState {
  body: BodyLock | null;
  containers: Map<HTMLElement, ContainerLock>;
}

const STATE_KEY = "__cobuntuScrollLock";

function state(): LockState {
  const g = globalThis as unknown as Record<string, LockState | undefined>;
  if (!g[STATE_KEY]) g[STATE_KEY] = { body: null, containers: new Map() };
  return g[STATE_KEY]!;
}

const BODY_PROPS = ["overflow", "position", "top", "left", "right", "width", "paddingRight", "overscrollBehavior"] as const;
const HTML_PROPS = ["overscrollBehavior", "scrollBehavior"] as const;
const CONTAINER_PROPS = ["overflow", "overscrollBehavior"] as const;

function save(el: HTMLElement, props: readonly string[]): SavedStyles {
  const out: SavedStyles = {};
  const style = el.style as unknown as Record<string, string>;
  for (const p of props) out[p] = style[p] ?? "";
  return out;
}

function restore(el: HTMLElement, saved: SavedStyles) {
  const style = el.style as unknown as Record<string, string>;
  for (const [p, v] of Object.entries(saved)) style[p] = v;
}

function lockBody() {
  const s = state();
  if (s.body) {
    s.body.count += 1;
    return;
  }
  const body = document.body;
  const html = document.documentElement;
  const scrollY = window.scrollY || window.pageYOffset || 0;
  // The scrollbar disappears once the body is fixed; pad by its width so the
  // page does not jump sideways under the popup on desktop.
  const scrollbar = Math.max(0, window.innerWidth - html.clientWidth);
  s.body = { count: 1, scrollY, body: save(body, BODY_PROPS), html: save(html, HTML_PROPS) };
  body.style.overflow = "hidden";
  body.style.position = "fixed";
  body.style.top = `-${scrollY}px`;
  body.style.left = "0";
  body.style.right = "0";
  body.style.width = "100%";
  body.style.overscrollBehavior = "none";
  if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;
  html.style.overscrollBehavior = "none";
}

function unlockBody() {
  const s = state();
  if (!s.body) return;
  s.body.count -= 1;
  if (s.body.count > 0) return;
  const { scrollY, body, html } = s.body;
  s.body = null;
  restore(document.body, body);
  // A smooth scroll-behavior on <html> would animate the jump back; it has to
  // land instantly where the reader was.
  document.documentElement.style.scrollBehavior = "auto";
  try {
    window.scrollTo(0, scrollY);
  } catch {
    /* jsdom-like environments without scrollTo */
  }
  restore(document.documentElement, html);
}

function lockContainer(el: HTMLElement) {
  const s = state();
  const held = s.containers.get(el);
  if (held) {
    held.count += 1;
    return;
  }
  s.containers.set(el, { count: 1, saved: save(el, CONTAINER_PROPS) });
  // overflow:hidden keeps scrollTop, so there is nothing to put back here.
  el.style.overflow = "hidden";
  el.style.overscrollBehavior = "contain";
}

function unlockContainer(el: HTMLElement) {
  const s = state();
  const held = s.containers.get(el);
  if (!held) return;
  held.count -= 1;
  if (held.count > 0) return;
  s.containers.delete(el);
  restore(el, held.saved);
}

export interface ScrollLockOptions {
  /**
   * An element the app scrolls instead of the body. Pass the element (or a ref
   * to it); it is locked alongside the body.
   */
  container?: HTMLElement | null | React.RefObject<HTMLElement | null>;
  /** Pin the body too. Default true; turn off only when the body cannot scroll. */
  body?: boolean;
}

// useLayoutEffect so the page is pinned before the popup paints (no frame where
// the page scrolls under a visible sheet); useEffect on the server.
const useIsoLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

/**
 * Lock page scrolling while `active` is true. Safe to nest: every popup calls it
 * and the page unlocks only when the last one closes.
 */
export function useScrollLock(active: boolean, opts: ScrollLockOptions = {}) {
  const { container, body = true } = opts;
  useIsoLayoutEffect(() => {
    if (!active || typeof document === "undefined") return;
    // A ref is read here, not during render: refs are attached before layout
    // effects run, so the element exists by now even on the first open.
    const el =
      container && "current" in container ? container.current : (container as HTMLElement | null | undefined);
    if (body) lockBody();
    if (el) lockContainer(el);
    return () => {
      if (el) unlockContainer(el);
      if (body) unlockBody();
    };
  }, [active, body, container]);
}

/** Test helper: how many locks hold the body right now (0 when unlocked). */
export function scrollLockCount(): number {
  return state().body?.count ?? 0;
}
