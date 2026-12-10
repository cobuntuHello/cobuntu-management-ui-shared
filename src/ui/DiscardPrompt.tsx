"use client";

import * as React from "react";
import { useSharedT } from "../i18n";
import { ModalShell, MODAL_BUTTON_PRIMARY, MODAL_BUTTON_PRIMARY_STYLE, MODAL_BUTTON_SECONDARY, MODAL_BUTTON_SECONDARY_STYLE } from "./ModalShell";
import { Trash2 } from "lucide-react";

export interface DiscardPromptProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title?: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
}

/**
 * Standard "you have unsaved changes" dialog. Sits on top of the modal
 * triggering it; the outer ModalShell's `dismissOnBackdrop` should be
 * false while this is open to avoid double-dismiss races.
 */
export function DiscardPrompt({
  open,
  onCancel,
  onConfirm,
  title: titleProp,
  message: messageProp,
  confirmLabel: confirmLabelProp,
  cancelLabel: cancelLabelProp,
}: DiscardPromptProps) {
  const t = useSharedT("shared.managementUi.discardPrompt");
  const title = titleProp ?? t("title");
  const message = messageProp ?? t("message");
  const confirmLabel = confirmLabelProp ?? t("confirmLabel");
  const cancelLabel = cancelLabelProp ?? t("cancelLabel");
  if (!open) return null;
  return (
    <ModalShell
      icon={<Trash2 />}
      open
      onClose={onCancel}
      width="sm"
      dismissOnBackdrop
      title={title}
      footer={
        <div className="flex justify-end gap-2">
          {/* Secondary action = muted-bg button, not a bare text link,
              matching this wizard's other modal footers. */}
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
            style={{ background: "#dc2626" }}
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
