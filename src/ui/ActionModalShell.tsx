"use client";

import * as React from "react";
import { useSharedT } from "../i18n";
import { createPortal } from "react-dom";
import { usePortalTarget } from "./portalContainer";
import { ModalIconWell, ModalCloseButton } from "./ModalShell";
import { useSheet } from "./useSheet";
import { DiscardPrompt } from "./DiscardPrompt";

/**
 * The full-bleed-on-mobile action modal used by every "do something to people"
 * surface: add attendees, invite guests, add a host, add a co-seller.
 *
 * ── Why it lives here now ───────────────────────────────────────────
 *
 * It was AttendeesActionModalShell inside the events package, and it was the
 * reason the events host flow felt good and the product co-seller flow did
 * not. The product package had its own plain ModalShell, so the two surfaces
 * for the same job (give this person management access to this thing) behaved
 * differently on mobile, animated differently, and dismissed differently.
 * Copying it would have made a third divergent copy; this is the same shell,
 * consumed twice.
 *
 * The events package re-exports it under the old name, so its existing
 * callers are untouched.
 *
 * Responsive posture:
 *   - mobile (<640px): full-screen, sticky header + sticky CTA bar,
 *     safe-area insets respected, swipe-down dismiss.
 *   - tablet/desktop (≥640px): centered 720px × min(80vh, 720px) card
 *     with rounded-2xl + backdrop blur.
 *
 * Animation:
 *   - mobile: slide-up 220ms ease-out.
 *   - desktop: scale 0.96 → 1 + fade 220ms ease-out.
 *   - `prefers-reduced-motion: reduce` drops everything to opacity-only.
 *
 * Dismiss:
 *   - ✕ button (always)
 *   - Esc key
 *   - Outside-click on backdrop (desktop only)
 *   - Drag-down past 80px on mobile (handled inside the shell)
 *   - Unsaved-changes guard via `unsavedCount` — when > 0, any dismiss path
 *     asks first in `DiscardPrompt`, using `unsavedMessage` so the wording can
 *     name whatever the consumer actually has staged. Never the browser's own
 *     confirm (`__tests__/no-browser-dialogs.test.ts`).
 */
export interface ActionModalShellProps {
    title: string;
    subtitle?: string;
    /** The header icon, shown in a grey well left of the title (refined look). */
    icon?: React.ReactNode;
    isOpen: boolean;
    /**
     * Number of unsaved items staged. When > 0, dismiss paths confirm before
     * closing. Pass 0 to skip the guard.
     */
    unsavedCount?: number;
    /**
     * The confirm text for that guard, given the count. Defaults to the
     * events wording so the attendee modals read exactly as they did.
     */
    unsavedMessage?: (count: number) => string;
    onClose: () => void;
    /** Render slot for the CTA bar, positioned sticky with safe-area padding. */
    footer: React.ReactNode;
    children: React.ReactNode;
}

/* The default text; the host can still replace it with `unsavedMessage`. */
function defaultUnsavedMessage(count: number, tChrome: (k: string, v?: Record<string, number>) => string): string {
    return tChrome("unsavedRecipients", { count });
}

/**
 * "You have 2 recipients staged. Discard and close?" in the window's two parts:
 * the question is the title and what comes before it explains it. Anything else
 * goes under the window's own title, whole.
 */
export function splitUnsaved(text: string): { title?: string; message: string } {
    const m = /^([\s\S]*[.\u3002])\s*([^.\u3002]+[?\uFF1F;])$/.exec(text.trim());
    return m ? { title: m[2].trim(), message: m[1].trim() } : { message: text };
}

export function ActionModalShell({
    title,
    subtitle,
    icon,
    isOpen,
    unsavedCount = 0,
    unsavedMessage: unsavedMessageProp,
    onClose,
    footer,
    children,
}: ActionModalShellProps) {
    const portalTarget = usePortalTarget();
    const tChrome = useSharedT("shared.managementUi.modalChrome");
    const unsavedMessage = unsavedMessageProp ?? ((count: number) => defaultUnsavedMessage(count, tChrome));
    const [asking, setAsking] = React.useState(false);
    const sheet = useSheet({
        open: isOpen,
        onClose,
        canDismiss: () => {
            // Escape while the question is up lands here too, and means "keep editing".
            if (unsavedCount > 0) setAsking((was) => !was);
            return unsavedCount === 0;
        },
    });
    // Closed or emptied underneath the question: there is nothing left to ask.
    if (asking && (!isOpen || unsavedCount === 0)) setAsking(false);

    if (!sheet.mounted || typeof document === "undefined" || !portalTarget) return null;

    const shell = createPortal(
        <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center" aria-modal="true" role="dialog">
            {/* Backdrop */}
            <div data-window-dim="" ref={sheet.scrimRef} onClick={sheet.dismiss} className="absolute inset-0 bg-black/40 sm:backdrop-blur-md" />

            {/* Card */}
            <div data-window="sm"
                ref={sheet.panelRef}
                className="relative w-full h-full sm:h-auto sm:w-[560px] sm:max-h-[min(80vh,720px)] bg-white shadow-2xl flex flex-col overflow-hidden sm:rounded-2xl"
            >
                {/* Drag handle (mobile only) */}
                <div className="sm:hidden flex justify-center pt-2 pb-1 shrink-0">
                    <div className="h-1 w-12 rounded-full bg-zinc-300" aria-hidden />
                </div>

                {/* Header: the same as every other window -- the icon in its
                    grey well, the title and the line under it, the X chip at
                    the top right. No rule under it: the search field below is
                    framed on its own, so a full-bleed line only added a seam. */}
                <div className="flex items-start gap-3 px-5 sm:px-6 pt-2 sm:pt-6 pb-4 shrink-0">
                    {icon && <ModalIconWell>{icon}</ModalIconWell>}
                    <div className={icon ? "min-w-0 flex-1 self-center" : "min-w-0 flex-1"}>
                        <h2 className="text-[15px] font-semibold leading-tight text-zinc-900 truncate">{title}</h2>
                        {subtitle && (
                            <p className="text-[13px] text-zinc-500 mt-0.5 line-clamp-2">{subtitle}</p>
                        )}
                    </div>
                    <ModalCloseButton onClose={sheet.dismiss} label={tChrome("close")} />
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto">{children}</div>

                {/* Footer (sticky CTA) */}
                <div
                    className="px-5 sm:px-6 pt-3 shrink-0 bg-white"
                    style={{ paddingBottom: "max(env(safe-area-inset-bottom), 20px)" }}
                >
                    {footer}
                </div>
            </div>
        </div>,
        portalTarget,
    );
    return (
        <>
            {shell}
            <DiscardPrompt
                open={asking}
                {...splitUnsaved(unsavedMessage(unsavedCount))}
                onCancel={() => setAsking(false)}
                onConfirm={() => { setAsking(false); sheet.leave(); }}
            />
        </>
    );
}
