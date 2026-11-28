import * as React from "react";
import type { SettingsIconName } from "./types";

/*
 * The glyphs from the approved board (direction C): 18px outline icons at a
 * 1.6 stroke, drawn in currentColor so the row decides the colour.
 */
function Glyph({ size = 18, stroke = 1.6, children }: { size?: number; stroke?: number; children: React.ReactNode }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
             strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
            {children}
        </svg>
    );
}

const ROW_ICONS: Record<SettingsIconName, React.ReactNode> = {
    visibility: <Glyph><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></Glyph>,
    access: <Glyph><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></Glyph>,
    landingPage: <Glyph><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M7 13h6M7 16h4" /></Glyph>,
    afterCheckout: <Glyph><path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></Glyph>,
    approval: <Glyph><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="m9 12 2 2 4-4" /></Glyph>,
    refundPolicy: <Glyph><path d="M3 12a9 9 0 1 0 3.6-7.2" /><polyline points="3 4 3 10 9 10" /></Glyph>,
};

export function isSettingsIconName(icon: unknown): icon is SettingsIconName {
    return typeof icon === "string" && Object.prototype.hasOwnProperty.call(ROW_ICONS, icon);
}

/** A row's icon: one of the named glyphs, or whatever node the host passed. */
export function RowIcon({ icon }: { icon: SettingsIconName | React.ReactNode }) {
    return <>{isSettingsIconName(icon) ? ROW_ICONS[icon] : icon}</>;
}

export function ChevronIcon() {
    return <Glyph size={16} stroke={2}><polyline points="9 18 15 12 9 6" /></Glyph>;
}

export function CloseChevronsIcon() {
    return <Glyph size={18} stroke={2}><polyline points="13 17 18 12 13 7" /><polyline points="6 17 11 12 6 7" /></Glyph>;
}

export function LockIcon({ size = 15 }: { size?: number }) {
    return <Glyph size={size} stroke={1.8}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></Glyph>;
}

export function InfoIcon() {
    return <Glyph size={15} stroke={1.8}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></Glyph>;
}
