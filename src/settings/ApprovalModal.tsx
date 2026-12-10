"use client";

import * as React from "react";
import { useSharedT } from "../i18n";
import { ActionModalShell } from "../ui/ActionModalShell";
import { SETTINGS_DRAWER_NS } from "./copy";
import { ModalActions, RadioCard } from "./RadioCard";
import { ERROR, MUTED } from "./tokens";
import type { SettingsUnit } from "./types";
import { ShieldCheck } from "lucide-react";

/**
 * Approval, as a row that opens this modal, on events, products and courses
 * (T-444 decision 3). Products had an in-row switch and events a modal; a
 * switch flips on a stray tap, and this setting decides whether a buyer's
 * money is held, so it gets the same deliberate two-card choice everywhere.
 *
 *   Confirm instantly      people are in as soon as they register or pay
 *   You approve each one   each one waits for the host's decision
 *
 * The explanations differ per item kind (`unit`), as whole sentences: for an
 * event the queue is in Attendees, for a product or course the payment is
 * held until the seller decides.
 *
 * Save hands the new value to the host (`onSave`), which writes it however its
 * package does. A thrown error is shown here and the modal stays open; on
 * success it closes. Nothing is saved until Save, so Cancel is always safe.
 */
export interface ApprovalModalProps {
    isOpen: boolean;
    onClose: () => void;
    unit: SettingsUnit;
    /** The item's `requiresApproval` now. */
    requiresApproval: boolean;
    onSave: (next: boolean) => Promise<void> | void;
    /**
     * People already waiting for a decision. Turning approval off does not let
     * them in, so when this is above zero the modal says so.
     */
    pendingCount?: number;
}

export function ApprovalModal({ isOpen, onClose, unit, requiresApproval, onSave, pendingCount = 0 }: ApprovalModalProps) {
    const t = useSharedT(SETTINGS_DRAWER_NS);
    const [value, setValue] = React.useState(requiresApproval);
    const [busy, setBusy] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);
    const name = React.useId();

    // Each opening starts from what is saved, not from the last visit's answer.
    React.useEffect(() => {
        if (isOpen) {
            setValue(requiresApproval);
            setError(null);
        }
    }, [isOpen, requiresApproval]);

    const strandsPending = !value && requiresApproval && pendingCount > 0;

    async function save() {
        if (busy || value === requiresApproval) return;
        setBusy(true);
        setError(null);
        try {
            await onSave(value);
            onClose();
        } catch (e: unknown) {
            const message = e instanceof Error ? e.message : typeof e === "string" ? e : "";
            setError(message || t("approvalModal.failed"));
        } finally {
            setBusy(false);
        }
    }

    const pick = (v: "instant" | "review") => setValue(v === "review");

    return (
        <ActionModalShell
          icon={<ShieldCheck />}
            title={t("approvalModal.title")}
            subtitle={t("approvalModal.subtitle", { unit })}
            isOpen={isOpen}
            onClose={onClose}
            footer={
                <ModalActions
                    cancelLabel={t("cancel")}
                    saveLabel={busy ? t("saving") : t("save")}
                    onCancel={onClose}
                    onSave={() => void save()}
                    saveDisabled={value === requiresApproval}
                    busy={busy}
                />
            }
        >
            {/* ActionModalShell leaves the body's padding to its content. */}
            <div className="space-y-3 px-5 py-4 sm:px-6" data-testid="approval-modal">
                <fieldset className="space-y-2.5">
                    <legend className="sr-only">{t("approvalModal.title")}</legend>
                    <RadioCard
                        name={name}
                        value="instant"
                        checked={!value}
                        onSelect={pick}
                        title={t("approvalModal.instantTitle")}
                        body={t("approvalModal.instantBody", { unit })}
                    />
                    <RadioCard
                        name={name}
                        value="review"
                        checked={value}
                        onSelect={pick}
                        title={t("approvalModal.reviewTitle")}
                        body={t("approvalModal.reviewBody", { unit })}
                    />
                </fieldset>
                {strandsPending ? (
                    <p data-testid="approval-strand-note" className="text-[12.5px] leading-[18px]" style={{ color: MUTED }}>
                        {t("approvalModal.strandPending", { count: pendingCount })}
                    </p>
                ) : null}
                {error ? <p role="alert" className="text-[12.5px]" style={{ color: ERROR }}>{error}</p> : null}
            </div>
        </ActionModalShell>
    );
}
