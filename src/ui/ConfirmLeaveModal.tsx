"use client";

import * as React from "react";
import { useSharedT } from "../i18n";
import { ModalShell, MODAL_BUTTON_PRIMARY, MODAL_BUTTON_PRIMARY_STYLE, MODAL_BUTTON_SECONDARY, MODAL_BUTTON_SECONDARY_STYLE } from "./ModalShell";
import { LogOut } from "lucide-react";

export interface ConfirmLeaveModalProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title?: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
}

/**
 * Generic "you're about to be taken somewhere else" dialog.
 *
 * Sibling of `DiscardPrompt`, not a replacement for it: that one confirms
 * losing unsaved edits, this one confirms a navigation away from the current
 * flow entirely (e.g. off to Stripe Connect onboarding). Both packages
 * (`@cobuntu/product-management-ui`, `@cobuntu/event-management-ui`) today
 * redirect via `window.location.href` the instant a buyer taps a "Paid"
 * pricing preset with no Stripe account connected -- a jarring pattern
 * interrupt with zero warning. This gives callers a confirm step first;
 * every string is overridable since the two destinations (and what comes
 * after "continue") differ.
 */
export function ConfirmLeaveModal({
  open,
  onCancel,
  onConfirm,
  title: titleProp,
  message: messageProp,
  confirmLabel: confirmLabelProp,
  cancelLabel: cancelLabelProp,
}: ConfirmLeaveModalProps) {
  const t = useSharedT("shared.managementUi.confirmLeaveModal");
  const title = titleProp ?? t("title");
  const message = messageProp ?? t("message");
  const confirmLabel = confirmLabelProp ?? t("confirmLabel");
  const cancelLabel = cancelLabelProp ?? t("cancelLabel");
  if (!open) return null;
  return (
    <ModalShell
      icon={<LogOut />}
      open
      onClose={onCancel}
      width="sm"
      dismissOnBackdrop
      title={title}
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className={MODAL_BUTTON_SECONDARY}
            style={MODAL_BUTTON_SECONDARY_STYLE}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={MODAL_BUTTON_PRIMARY}
            style={MODAL_BUTTON_PRIMARY_STYLE}
          >
            {confirmLabel}
          </button>
        </div>
      }
    >
      <p className="text-[13px] text-zinc-600">{message}</p>
    </ModalShell>
  );
}
