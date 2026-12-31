"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { usePortalTarget } from "../ui/portalContainer";
import { LAYERS } from "../ui/layers";
import { MarkdownEditor, preloadDescriptionEditor } from "./MarkdownEditor";
import { ImageCropForm } from "./ImageCropModal";
import { ImageCropHostContext, type ImageCropHost, type ImageCropRequest } from "./imageCropHost";
import { AlignLeft, Crop } from "lucide-react";
import { useSharedT } from "../i18n";
import { ModalIconWell, ModalCloseButton, MODAL_BUTTON_PRIMARY, MODAL_BUTTON_PRIMARY_STYLE, MODAL_BUTTON_SECONDARY, MODAL_BUTTON_SECONDARY_STYLE } from "../ui/ModalShell";
import { useSheet } from "../ui/useSheet";

/**
 * The one "write a description" dialog for events, products and courses.
 *
 * The writing surface fills the window; the counter and the buttons share the
 * row under it.
 *
 * Phones get a full-height sheet sized to the VISUAL viewport, so the on-screen
 * keyboard shortens the sheet instead of covering the text being typed. While it
 * is up the subtitle steps aside: what is left belongs to the text.
 *
 * The dialog edits a DRAFT. Done hands the draft to `onDone`; Cancel drops it.
 * Adding an image opens the crop as a SECOND STEP OF THIS SAME WINDOW (not a window
 * over it): the content swaps to the crop at the same size, the editor stays mounted
 * underneath so the draft and the caret are untouched, and Cancel or the X on the
 * crop step go back to writing. Apply uploads and goes back with the picture in.
 *
 * Esc and a backdrop click also cancel, but only while nothing has been typed:
 * once the draft differs from `value`, a stray click outside the panel must not
 * throw the writing away (a host lost a whole registration form to exactly that
 * in the tier modal, 2026-11-06). Cancel is the deliberate way out.
 */
export interface DescriptionDialogProps {
  open: boolean;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** The saved description. The draft is re-seeded from it each time the dialog opens. */
  value: string;
  placeholder?: string;
  cancelLabel: string;
  doneLabel: string;
  onCancel: () => void;
  onDone: (next: string) => void;
  /** Disables Done (and shows `busyLabel` on it) while the host saves. */
  busy?: boolean;
  busyLabel?: string;
  maxLength?: number;
}

const NARROW = "(max-width: 639px)";

const narrowScreen = () => typeof window !== "undefined" && !!window.matchMedia?.(NARROW)?.matches;

/** The visual viewport's box on a phone (keyboard excluded), or null on wider screens. */
function useNarrowVisualViewport(active: boolean): { top: number; height: number } | null {
  const [box, setBox] = React.useState<{ top: number; height: number } | null>(null);
  React.useEffect(() => {
    if (!active || typeof window === "undefined") return;
    const mq = window.matchMedia?.(NARROW);
    const vv = window.visualViewport;
    const update = () => {
      if (!mq?.matches) { setBox(null); return; }
      setBox(vv ? { top: vv.offsetTop, height: vv.height } : { top: 0, height: window.innerHeight });
    };
    update();
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    mq?.addEventListener?.("change", update);
    return () => {
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      mq?.removeEventListener?.("change", update);
    };
  }, [active]);
  return active ? box : null;
}

export function DescriptionDialog({
  open,
  title,
  subtitle,
  value,
  placeholder,
  cancelLabel,
  doneLabel,
  onCancel,
  onDone,
  busy = false,
  busyLabel,
  maxLength,
}: DescriptionDialogProps) {
  const tChrome = useSharedT("shared.managementUi.modalChrome");
  const portalTarget = usePortalTarget();
  const [draft, setDraft] = React.useState(value);
  // The image being cropped, when the window is on its second step; and whether one is being stored.
  // Numbered, so the next photo of several starts on a fresh crop.
  const [crop, setCrop] = React.useState<(ImageCropRequest & { id: number }) | null>(null);
  const crops = React.useRef(0);
  const [storing, setStoring] = React.useState(false);
  const host = React.useMemo<ImageCropHost>(() => ({ request: (r) => { const id = ++crops.current; setCrop((cur) => cur ?? { ...r, id }); } }), []);
  const downOnBackdrop = React.useRef(false);
  const narrow = useNarrowVisualViewport(open);
  const titleId = React.useId();

  // Re-seed on every open, so a cancelled draft never comes back. While rendering, not
  // after: the editor must open on the right text, not on the last draft for a moment.
  const [seeded, setSeeded] = React.useState(open);
  if (open !== seeded) {
    setSeeded(open);
    if (open) { setDraft(value); setCrop(null); setStoring(false); }
  }

  React.useEffect(() => { void preloadDescriptionEditor(); }, []);

  const dirty = draft !== value;

  // A stray tap or pull must not drop the crop step or typed text; Cancel and the X do.
  const sheet = useSheet({ open, onClose: onCancel, busy, canDismiss: () => !dirty && !crop, escape: false });
  const { panelRef, dismiss, leave } = sheet;

  // Back to writing BEFORE telling the editor: with several photos chosen it asks for the next crop at once.
  const leaveCrop = React.useCallback((tell: () => void) => { setCrop(null); tell(); }, []);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // The mention picker handles its own Escape and stops there.
      if (e.key !== "Escape" || e.defaultPrevented) return;
      // On the crop step Esc goes back to writing, never out of the dialog.
      if (crop) { e.preventDefault(); leaveCrop(crop.onCancel); return; }
      dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, crop, leaveCrop, dismiss]);

  if (!sheet.mounted || typeof document === "undefined" || !portalTarget) return null;

  const keyboardUp = !!narrow && window.innerHeight - narrow.height > 150;
  const muted = "color-mix(in srgb, var(--text-color, #18181b) 55%, transparent)";

  return createPortal(
    <div
      data-testid="description-dialog-backdrop"
      className="fixed inset-x-0 flex items-end justify-center sm:inset-y-0 sm:items-center sm:p-4"
      style={{
        zIndex: LAYERS.modal,
        ...(narrow ? { top: narrow.top, height: narrow.height } : { top: 0, bottom: 0 }),
      }}
      // Only a click that STARTED on the backdrop counts (see ModalShell).
      onMouseDown={(e) => { downOnBackdrop.current = e.target === e.currentTarget; }}
      onClick={(e) => {
        const startedHere = downOnBackdrop.current;
        downOnBackdrop.current = false;
        if (startedHere && e.target === e.currentTarget) dismiss();
      }}
    >
      <div data-window-dim="" ref={sheet.scrimRef} aria-hidden className="pointer-events-none absolute inset-0 bg-black/40" />
      <div data-window=""
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="relative flex w-full flex-col gap-4 rounded-t-2xl px-5 pt-5 shadow-xl sm:w-[720px] sm:max-w-full sm:rounded-2xl sm:px-6"
        style={{
          height: narrow ? Math.max(0, narrow.height - 12) : "min(640px, 85vh)",
          paddingBottom: "max(1.25rem, env(safe-area-inset-bottom, 0px))",
          background: "var(--bg-color, #ffffff)",
          color: "var(--text-color, #18181b)",
        }}
      >
        <div className="-mb-2 -mt-2.5 flex shrink-0 justify-center sm:hidden" aria-hidden>
          <span className="h-1 w-9 rounded-full" style={{ background: "color-mix(in srgb, var(--text-color, #18181b) 18%, transparent)" }} />
        </div>
        {!crop && (
        <div className="flex shrink-0 items-start gap-3">
          <ModalIconWell><AlignLeft /></ModalIconWell>
          <div className="min-w-0 flex-1 self-center">
          <h2 id={titleId} className="text-[15px] font-semibold leading-tight">
            {title}
          </h2>
          {subtitle && !keyboardUp && (
            <p className="mt-0.5 text-[13px] leading-snug" style={{ color: muted }}>{subtitle}</p>
          )}
          </div>
          {/* The X every window has. Like Cancel it is a deliberate way out,
              so it drops the draft even when something has been typed. */}
          <ModalCloseButton onClose={leave} label={tChrome("close")} />
        </div>
        )}

        {/* Step 2: the crop, in this same window. It takes the header, the body and the footer
            from the writing step, at the same size, so nothing jumps. */}
        {crop && (
          <ImageCropForm
            key={crop.id}
            fill
            file={crop.file}
            onCancel={() => leaveCrop(crop.onCancel)}
            onApply={(cut) => leaveCrop(() => crop.onApply(cut))}
          >
            {(p) => (
              <>
                <div className="flex shrink-0 items-start gap-3">
                  <ModalIconWell><Crop /></ModalIconWell>
                  <div className="min-w-0 flex-1 self-center">
                    <h2 id={titleId} className="text-[15px] font-semibold leading-tight">{p.title}</h2>
                    <p className="mt-0.5 text-[13px] leading-snug" style={{ color: muted }}>{p.subtitle}</p>
                  </div>
                  <ModalCloseButton onClose={p.cancel} label={tChrome("close")} />
                </div>
                <div className="flex min-h-0 flex-1 flex-col">{p.body}</div>
                <div className="shrink-0">{p.footer}</div>
              </>
            )}
          </ImageCropForm>
        )}

        {/* The editor stays mounted while the crop shows, so the draft and the caret are exactly as they were. */}
        <ImageCropHostContext.Provider value={host}>
        <div className={crop ? "hidden" : "min-h-0 flex-1"}>
          <MarkdownEditor
            fill
            // On a computer the caret waits at the end of the text. On a phone that would bring
            // the keyboard up over a window the person has not looked at yet.
            autoFocus={!narrowScreen()}
            onBusyChange={setStoring}
            value={draft}
            onChange={setDraft}
            placeholder={placeholder}
            maxLength={maxLength}
            actions={
              <>
                <button
                  type="button"
                  onClick={leave}
                  className={`${MODAL_BUTTON_SECONDARY} min-w-[104px] whitespace-nowrap`}
                  style={MODAL_BUTTON_SECONDARY_STYLE}
                >
                  {cancelLabel}
                </button>
                <button
                  type="button"
                  onClick={() => onDone(draft)}
                  disabled={busy || storing}
                  className={`${MODAL_BUTTON_PRIMARY} min-w-[104px] whitespace-nowrap`}
                  style={{ ...MODAL_BUTTON_PRIMARY_STYLE, color: "var(--brand-contrast, #fff)" }}
                >
                  {busy && busyLabel ? busyLabel : doneLabel}
                </button>
              </>
            }
          />
        </div>
        </ImageCropHostContext.Provider>
      </div>
    </div>,
    portalTarget,
  );
}
