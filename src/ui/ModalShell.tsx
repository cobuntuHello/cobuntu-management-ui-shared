"use client";

import * as React from "react";
import { useSharedT } from "../i18n";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "../lib/cn";
import { usePortalTarget } from "./portalContainer";
import { useScrollLock } from "./useScrollLock";
import { useV2Window } from "../create/v2/window";
import { useSheet } from "./useSheet";

/**
 * Fixed-height modal with header/body/footer slots.
 *
 * The previous shell in each consumer package let the modal grow to
 * whatever its content needed, which made tall modals jump on every
 * step change. Here the body is scroll-locked at min(content, 80vh) so
 * the chrome stays put while the inner step swaps.
 *
 * Width presets cover the common sizes; pass a Tailwind class via
 * `width` to override.
 */
export type ModalShellWidth = "sm" | "md" | "lg" | string;

const WIDTH_PRESETS: Record<"sm" | "md" | "lg", string> = {
  sm: "w-[420px]",
  md: "w-[560px]",
  lg: "w-[720px]",
};

export interface ModalShellProps {
  open?: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Element rendered between title and close button — wizard progress, tabs, etc. */
  headerExtra?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  width?: ModalShellWidth;
  /** Modal vertical room; defaults to 80vh so the body scroll lock is meaningful. */
  maxHeight?: string;
  /** Skip the default close button — useful when the parent renders a back arrow + custom close. */
  hideCloseButton?: boolean;
  /** Click on backdrop dismisses; set false for forms that should require explicit close. */
  dismissOnBackdrop?: boolean;
  className?: string;
  /**
   * No line under the header, no line or tint over the footer: one surface.
   * The house style for new dialogs (the discount code editor first); off by
   * default so the 49 existing dialogs look exactly as before.
   */
  plain?: boolean;
  /** The header icon. In a v2 wizard window it sits in the round chip above the
   *  title; everywhere else it sits in a grey well to the left of the title, so
   *  every window says at a glance what it is about. */
  icon?: React.ReactNode;
  /**
   * On a phone (under 640px) the window rises from the bottom edge as a
   * drawer, full width with rounded top corners, instead of floating in the
   * middle. From 640px up it is the centered window it always was. Off by
   * default so every existing dialog looks exactly as before; the image crop
   * window opts in (pair it with a `width` like "w-full sm:w-[640px]").
   */
  sheetOnPhone?: boolean;
}

/**
 * The grey icon well every window header leads with (refined look): a 40px
 * circle in a soft grey with the glyph in the secondary ink. Calm, not a badge:
 * no brand tint, no tilt. Mixed from currentColor, so it reads the same on a
 * white window (about rgba(21,21,21,.06) behind .64 ink) and on a dark
 * community theme. Exported so bespoke headers use the very same well.
 */
export function ModalIconWell({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full [&_svg]:h-5 [&_svg]:w-5", className)}
      style={{ color: "color-mix(in srgb, currentColor 64%, transparent)", background: "color-mix(in srgb, currentColor 10%, transparent)" }}
    >
      {children}
    </span>
  );
}

/**
 * The two footer buttons every window uses, so no window invents its own.
 *
 * Right-aligned, side by side, never stretched across the window. The
 * secondary (Cancel / Close) is a MUTED FILL, not a ghost: a bare word next to
 * a solid button reads as a link, and in a footer it is the one control that
 * must look pressable. The primary is the brand colour. Both mix from the
 * theme's text colour, so they sit right on a dark community theme too.
 */
export const MODAL_BUTTON_SECONDARY =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-[var(--radius-button,10px)] px-4 text-[13px] font-medium cursor-pointer transition-[filter,opacity] hover:brightness-95 disabled:opacity-40 disabled:cursor-not-allowed";
export const MODAL_BUTTON_SECONDARY_STYLE: React.CSSProperties = {
  background: "color-mix(in srgb, var(--text-color, #18181b) 7%, transparent)",
  color: "var(--text-color, #18181b)",
};
export const MODAL_BUTTON_PRIMARY =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-[var(--radius-button,10px)] px-5 text-[13px] font-semibold text-white cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed";
export const MODAL_BUTTON_PRIMARY_STYLE: React.CSSProperties = {
  background: "var(--brand-color, #18181b)",
};

/**
 * The X every window has at its top right: a 32px circle on a muted fill,
 * the same chip ModalShell draws itself. Exported for windows that draw their
 * own header (bespoke layouts, the events and products packages' headings).
 */
export function ModalCloseButton({ onClose, label, className }: { onClose: () => void; label: string; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label={label}
      className={cn("shrink-0 -mr-1 -mt-1 flex h-8 w-8 items-center justify-center rounded-full cursor-pointer transition-colors", className)}
      style={{
        color: "color-mix(in srgb, var(--text-color, #18181b) 55%, transparent)",
        background: "color-mix(in srgb, var(--text-color, #18181b) 6%, transparent)",
      }}
    >
      <X className="size-4" />
    </button>
  );
}

export function ModalShell({
  open = true,
  onClose,
  title,
  subtitle,
  headerExtra,
  footer,
  children,
  width = "md",
  maxHeight = "80vh",
  hideCloseButton = false,
  dismissOnBackdrop = true,
  className,
  plain = false,
  icon,
  sheetOnPhone = false,
}: ModalShellProps) {
  // Inside a v2 create wizard every window takes the playful look.
  const v2 = useV2Window();
  // Inside an embedding host's themed wrapper when it provides one.
  const portalTarget = usePortalTarget();
  // Every wizard window is a ModalShell: the page behind must not scroll (iOS too).
  useScrollLock(open);
  const tChrome = useSharedT("shared.managementUi.modalChrome");
  // Did the current press START on the backdrop? See the backdrop's onClick.
  const downOnBackdrop = React.useRef(false);
  // Only the drawer variant moves; a plain dialog opens in place, as it always has.
  const sheet = useSheet({ open: open && sheetOnPhone, onClose, escape: false });
  const close = sheetOnPhone ? sheet.dismiss : onClose;
  // SSR guard: createPortal needs document.
  if (typeof document === "undefined" || !(open || sheet.mounted) || !portalTarget) return null;

  const widthClass =
    width === "sm" || width === "md" || width === "lg"
      ? WIDTH_PRESETS[width]
      : width;

  return createPortal(
    <div
      /*
       * z-[120], not z-50. The community app's left sidebar sits at z-[52]
       * / z-[53] / z-[60], so at z-50 the backdrop dimmed the page but the
       * nav stayed lit and clickable — reported 2026-08-08 against the tier
       * modal on /marketplace/new. The admin app never showed it because its
       * rail is z-30.
       *
       * The ceiling matters as much as the floor. This has to stay BELOW the
       * portalled popovers that open from inside a modal, or they render
       * behind it: the community app's Select is z-[200] and the admin's
       * DatePicker is z-[9999]. 120 clears every app shell and stays under
       * both. Anything opening from inside a modal must be above this.
       *
       * That last sentence was a comment and nothing else, so it did not hold:
       * the management packages' date picker stayed at z-[60] when this moved
       * from 50 to 120, and the calendar opened behind the modal it belongs
       * to. The numbers now live together in ui/layers.ts -- LAYERS.modal is
       * this one, LAYERS.popoverInModal is what a calendar takes.
       */
      className={cn(
        "fixed inset-0 flex justify-center z-[120]",
        sheetOnPhone ? "items-end p-0 sm:items-center sm:p-4" : "bg-black/40 items-center p-4",
      )}
      data-testid="modal-backdrop"
      data-window-dim={sheetOnPhone ? undefined : ""}
      /*
       * Dismiss only on a click that STARTED and ended on the backdrop.
       *
       * The browser fires "click" on the nearest common ancestor of the
       * mousedown and mouseup targets. Press inside the panel and release
       * outside it (overshooting a text selection, or the panel shrinking under
       * the cursor as a sub-step swaps) and that ancestor is this backdrop, so a
       * plain onClick closed the modal and discarded whatever was being typed.
       * Impact Hub Porto's host lost every registration-form question she wrote
       * in the tier modal this way (2026-11-06). Verified in headless Chrome on
       * production: a press in the question's Label input released over the
       * backdrop closed the modal.
       */
      onMouseDown={(e) => { downOnBackdrop.current = e.target === e.currentTarget; }}
      onClick={(e) => {
        const startedHere = downOnBackdrop.current;
        downOnBackdrop.current = false;
        if (dismissOnBackdrop && startedHere && e.target === e.currentTarget) close();
      }}
    >
      {/* Its own layer, so it can fade while the panel slides. Clicks go to the backdrop itself. */}
      {sheetOnPhone && <div data-window-dim="" ref={sheet.scrimRef} aria-hidden className="pointer-events-none absolute inset-0 bg-black/40" />}
      <div
        data-window=""
        ref={sheetOnPhone ? sheet.panelRef : undefined}
        className={cn(
          sheetOnPhone && "relative",
          v2
            ? "rounded-[22px] shadow-2xl flex flex-col cw2-shell"
            : sheetOnPhone
              ? "rounded-t-2xl sm:rounded-xl shadow-xl flex flex-col"
              : "rounded-xl shadow-xl flex flex-col",
          widthClass,
          className,
        )}
        // Theme-aware: consuming apps that set --bg-color / --text-color / --brand-color
        // (the community-app, per community) get the community's theme; apps that don't
        // (the admin) fall back to the original white/zinc light look.
        style={{ maxHeight, background: v2 ? "#ffffff" : "var(--bg-color, #ffffff)", color: "var(--text-color, #18181b)" }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {sheetOnPhone && (
          <div className="flex shrink-0 justify-center pt-2.5 sm:hidden" aria-hidden>
            <span className="h-1 w-9 rounded-full" style={{ background: "color-mix(in srgb, var(--text-color, #18181b) 18%, transparent)" }} />
          </div>
        )}
        {(title || headerExtra || !hideCloseButton) && (
          <header
            className={v2 ? "flex items-start gap-3 px-7 pt-7 pb-1" : `flex items-start gap-3 px-6 pt-5 ${plain ? "pb-1" : "pb-4 border-b"}`}
            style={v2 ? undefined : { borderColor: "color-mix(in srgb, var(--text-color, #18181b) 10%, transparent)" }}
          >
            {!v2 && icon && <ModalIconWell>{icon}</ModalIconWell>}
            <div className={!v2 && icon ? "flex-1 min-w-0 self-center" : "flex-1 min-w-0"}>
              {v2 && icon && (
                <span aria-hidden className="cw2-wbadge mb-4">{icon}</span>
              )}
              {title && (
                <h2 className={v2 ? "text-[22px] font-bold leading-tight tracking-tight" : "text-[15px] font-semibold leading-tight truncate"}>
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className={v2 ? "mt-1.5 text-[14px] leading-relaxed text-zinc-600" : "text-[13px] mt-0.5"} style={v2 ? undefined : { color: "color-mix(in srgb, var(--text-color, #18181b) 55%, transparent)" }}>{subtitle}</p>
              )}
              {headerExtra && <div className="mt-3">{headerExtra}</div>}
            </div>
            {!hideCloseButton && (
              <button
                type="button"
                onClick={close}
                aria-label={tChrome("close")}
                // Muted circular chip, matching every other dismissible
                // surface's close control (ActionModalShell, the wizard's
                // tip banner) -- this shell's own X used to be a bare
                // unfilled icon, the one dismiss affordance in the product
                // that didn't match the rest.
                className={v2 ? "shrink-0 -mr-2 -mt-2 w-11 h-11 rounded-full flex items-center justify-center cursor-pointer" : "shrink-0 -mr-1 -mt-1 w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors"}
                style={v2 ? undefined : {
                  color: "color-mix(in srgb, var(--text-color, #18181b) 55%, transparent)",
                  background: "color-mix(in srgb, var(--text-color, #18181b) 6%, transparent)",
                }}
              >
                {v2 ? (<span className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-[color:var(--mg-well-flat,#ececee)] text-zinc-600"><X className="size-4" /></span>) : <X className="size-4" />}
              </button>
            )}
          </header>
        )}

        <div className={v2 ? "flex-1 min-h-0 overflow-y-auto px-7 py-5" : "flex-1 min-h-0 overflow-y-auto px-6 py-5"}>
          {children}
        </div>

        {footer && (
          <footer
            className={v2
              ? "px-7 py-4 rounded-b-[22px] border-t border-[color:var(--mg-line,#ececee)] bg-white"
              // A drawer sits on the screen's bottom edge: square corners there, and clear of the home indicator.
              : `px-6 py-4 ${sheetOnPhone ? "sm:rounded-b-xl pb-[max(1rem,env(safe-area-inset-bottom))]" : "rounded-b-xl"} ${plain ? "pt-2" : "border-t"}`}
            style={plain || v2 ? undefined : {
              borderColor: "color-mix(in srgb, var(--text-color, #18181b) 10%, transparent)",
              background: "color-mix(in srgb, var(--text-color, #18181b) 3%, transparent)",
            }}
          >
            {footer}
          </footer>
        )}
      </div>
    </div>,
    portalTarget,
  );
}
