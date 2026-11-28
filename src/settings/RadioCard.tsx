"use client";

import * as React from "react";
import { BRAND, FAINT, HAIRLINE, INK, MUTED, SURFACE } from "./tokens";

/**
 * One choice in a settings modal: a real radio inside a label, drawn as a card
 * (the WhoCanSee board). The input stays in the page (visually hidden) so
 * arrow keys, screen readers and form semantics all work as radios do.
 *
 * A disabled card stays visible with its `reason`, rather than vanishing: the
 * person can see the choice exists and why it is not open to them yet.
 */
export function RadioCard<V extends string>({
    name,
    value,
    checked,
    disabled = false,
    onSelect,
    title,
    body,
    reason,
}: {
    name: string;
    value: V;
    checked: boolean;
    disabled?: boolean;
    onSelect: (value: V) => void;
    title: string;
    body: string;
    /** Why a disabled card cannot be picked. */
    reason?: string;
}) {
    return (
        <label
            data-testid={`radio-card-${value}`}
            className={`relative flex min-h-[44px] items-start gap-3 rounded-xl border px-4 py-3.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[color:var(--brand-color,#18181b)] ${disabled ? "cursor-not-allowed" : "cursor-pointer"}`}
            style={{
                borderColor: checked ? BRAND : HAIRLINE,
                // A second pixel drawn inside, so picking a card does not shift the text.
                boxShadow: checked ? `inset 0 0 0 1px ${BRAND}` : undefined,
                background: checked ? "color-mix(in srgb, var(--brand-color, #18181b) 5%, var(--bg-color, #ffffff))" : SURFACE,
            }}
        >
            <input
                type="radio"
                name={name}
                value={value}
                checked={checked}
                disabled={disabled}
                onChange={() => onSelect(value)}
                className="sr-only"
            />
            <span className="block shrink-0 pt-0.5" aria-hidden="true">
                <span
                    className="flex h-5 w-5 items-center justify-center rounded-full border-2"
                    style={{ borderColor: checked ? BRAND : disabled ? HAIRLINE : FAINT }}
                >
                    {checked ? <span className="block h-2.5 w-2.5 rounded-full" style={{ background: BRAND }} /> : null}
                </span>
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-[14.5px] font-semibold" style={{ color: disabled ? MUTED : INK }}>{title}</span>
                <span className="text-[13px] leading-[19px]" style={{ color: disabled ? FAINT : MUTED }}>{body}</span>
                {disabled && reason ? (
                    <span className="mt-1 text-[12.5px] leading-[18px]" style={{ color: MUTED }}>{reason}</span>
                ) : null}
            </span>
        </label>
    );
}

/** The modal footer both settings modals use: Cancel, then Save. 44px tall. */
export function ModalActions({
    cancelLabel,
    saveLabel,
    onCancel,
    onSave,
    saveDisabled,
    busy,
}: {
    cancelLabel: string;
    saveLabel: string;
    onCancel: () => void;
    onSave: () => void;
    saveDisabled: boolean;
    busy: boolean;
}) {
    return (
        <div className="flex w-full justify-end gap-2">
            <button
                type="button"
                onClick={onCancel}
                disabled={busy}
                className="min-h-[44px] cursor-pointer rounded-[var(--button-radius,10px)] px-4 text-[14px] font-medium disabled:cursor-not-allowed disabled:opacity-50"
                style={{ background: "color-mix(in srgb, var(--text-color, #18181b) 7%, transparent)", color: INK }}
            >
                {cancelLabel}
            </button>
            <button
                type="button"
                onClick={onSave}
                disabled={saveDisabled || busy}
                className="min-h-[44px] cursor-pointer rounded-[var(--button-radius,10px)] px-[18px] text-[14px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
                style={{ background: BRAND }}
            >
                {saveLabel}
            </button>
        </div>
    );
}
