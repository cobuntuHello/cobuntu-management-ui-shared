"use client";

import { useCallback, useEffect, useRef } from "react";
import { useSheet } from "../../ui/useSheet";

/**
 * What every window on the listing page shares: the drawer motion on a phone,
 * the focus going in on open and back to its button on close.
 *
 * Mounted only while open, so there is no `open` here.
 */
export function useListingSheet(onClose: () => void, busy = false, options?: { escape?: boolean }) {
    const el = useRef<HTMLDivElement | null>(null);
    const { panelRef, scrimRef, dismiss } = useSheet({ open: true, onClose, busy, ...options });
    const ref = useCallback((node: HTMLDivElement | null) => {
        el.current = node;
        return panelRef(node);
    }, [panelRef]);
    useEffect(() => {
        const prev = document.activeElement as HTMLElement | null;
        // The panel is still sliding up: scrolling to it now would shift the page.
        el.current?.focus({ preventScroll: true });
        return () => { prev?.focus?.(); };
    }, []);
    return { ref, scrimRef, dismiss };
}
