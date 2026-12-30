"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { useSharedT } from "../i18n";
import { LAYERS } from "../ui/layers";
import { usePortalTarget } from "../ui/portalContainer";
import { useScrollLock } from "../ui/useScrollLock";
import { SETTINGS_DRAWER_NS } from "./copy";
import { ChevronIcon, InfoIcon, LockIcon, RowIcon } from "./icons";
import { FAINT, FOCUS_RING, INK, MUTED, SURFACE } from "./tokens";

/* The wizard v2 palette (create/v2): warm lines, a warm wash, brown labels. */
const V2_LINE = "color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent)";
const V2_DIVIDER = "color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent)";
const V2_WASH = "var(--mg-wash,#fafafa)";
const V2_LABEL = "color-mix(in srgb,var(--mg-ink,#151515) 44%,transparent)";
const V2_BRAND_WASH = "color-mix(in srgb, var(--brand-color, #cc8450) 12%, var(--mg-paper,#fff))";
const V2_BRAND_INK = "color-mix(in srgb, var(--brand-color, #cc8450) 78%, var(--mg-ink,#000))";

const SlidersIcon = () => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" /><line x1="12" y1="21" x2="12" y2="12" />
        <line x1="12" y1="8" x2="12" y2="3" /><line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" />
        <line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" />
    </svg>
);
const CloseXIcon = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
        <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
);
import type { SettingsGroup, SettingsRow } from "./types";

/**
 * The manage page's Settings drawer, for events, products and courses alike
 * (T-444, direction C, picked 28 Nov 2026).
 *
 * ── Why one drawer ──────────────────────────────────────────────────────────
 *
 * Events had theirs (event-management-ui SettingsDrawer), products and courses
 * shared another (product-management-ui ProductSettingsDrawer), and they had
 * drifted: grey caps labels against bold labels in tiles, approval as a modal
 * against a switch, "Normal confirmation" against "Cobuntu confirmation". A
 * leader who manages both saw two products. This is the one drawer both
 * packages render, so the rows, their order and their words cannot drift again.
 *
 * ── What it is, and what it is not ──────────────────────────────────────────
 *
 * Grouped cards: each group a title (and an optional helper line), then a
 * white card of rows, label on the left, value on the right, a chevron. It
 * renders the groups it is given and owns NO form state: an action row calls
 * the host's `onClick`, and the host opens its own modal (ApprovalModal,
 * MemberAccessModal, its landing page editor) on top. Which rows exist, which
 * are locked and what they say is the host's call, because only the host knows
 * its item and its viewer.
 *
 * Three row kinds:
 *   - action:   a real <button>, opens something.
 *   - locked:   value and a lock, not focusable; the group's `lockedNote` says
 *               who can change it.
 *   - disabled: greyed out, the value says why ("Add a paid ticket first"),
 *               aria-disabled. Refund policy on a free item is shown this way
 *               rather than hidden, so it is clear where it will appear.
 *
 * ── Square edges ────────────────────────────────────────────────────────────
 *
 * The panel has NO rounded corners (decided with the design, 28 Nov 2026; the
 * old drawers were rounded-l-2xl). The cards inside keep the community's own
 * card radius (--card-radius).
 *
 * ── Keyboard ────────────────────────────────────────────────────────────────
 *
 * Opening moves focus to the close button; Tab stays inside the panel; Escape
 * closes; closing puts focus back on whatever opened it (or `returnFocusRef`).
 * Escape is left alone while a dialog opened ON TOP of the drawer is showing,
 * so it closes that dialog and not both.
 */
export interface SettingsDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    groups: SettingsGroup[];
    /** Defaults to "Settings". */
    title?: string;
    /** One line at the top of the drawer, e.g. that the event has ended. */
    note?: React.ReactNode;
    /** Where focus goes when the drawer closes. Defaults to the element focused when it opened. */
    returnFocusRef?: React.RefObject<HTMLElement | null>;
}

const SLIDE_MS = 300;

function reducedMotion(): boolean {
    return typeof window !== "undefined"
        && typeof window.matchMedia === "function"
        && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Whether `panel` is the topmost modal layer on the page right now. */
function isTopLayer(panel: HTMLElement | null): boolean {
    if (!panel || typeof document === "undefined") return true;
    const layers = document.querySelectorAll('[aria-modal="true"]');
    const top = layers[layers.length - 1];
    return !top || top === panel || panel.contains(top);
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function SettingsDrawer({ isOpen, onClose, groups, title, note, returnFocusRef }: SettingsDrawerProps) {
    const t = useSharedT(SETTINGS_DRAWER_NS);
    const portalTarget = usePortalTarget();
    const titleId = React.useId();
    const [mounted, setMounted] = React.useState(isOpen);
    const [shown, setShown] = React.useState(false);
    const panelRef = React.useRef<HTMLDivElement>(null);
    const closeRef = React.useRef<HTMLButtonElement>(null);
    const openerRef = React.useRef<HTMLElement | null>(null);
    const wasOpenRef = React.useRef(false);
    const onCloseRef = React.useRef(onClose);
    onCloseRef.current = onClose;

    // Mount, slide in; slide out, unmount; and give focus back on close.
    React.useEffect(() => {
        if (isOpen) {
            wasOpenRef.current = true;
            // The element to give focus back to. Never one inside the panel: a
            // re-run of this effect (React's strict mode) would otherwise record
            // the close button, which is gone once the drawer closes.
            const active = typeof document !== "undefined" ? document.activeElement : null;
            if (active instanceof HTMLElement && active !== document.body && !panelRef.current?.contains(active)) {
                openerRef.current = active;
            }
            setMounted(true);
            let inner = 0;
            // Two frames, so the closed position paints before the slide starts.
            const outer = requestAnimationFrame(() => {
                inner = requestAnimationFrame(() => setShown(true));
            });
            return () => {
                cancelAnimationFrame(outer);
                cancelAnimationFrame(inner);
            };
        }
        setShown(false);
        if (wasOpenRef.current) {
            wasOpenRef.current = false;
            const target = returnFocusRef?.current ?? openerRef.current;
            openerRef.current = null;
            if (target && target.isConnected) target.focus();
        }
        const timer = setTimeout(() => setMounted(false), reducedMotion() ? 0 : SLIDE_MS);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen]);

    // Focus the close button once the panel is in the page.
    React.useEffect(() => {
        if (isOpen && mounted) closeRef.current?.focus();
    }, [isOpen, mounted]);

    React.useEffect(() => {
        if (!isOpen) return;
        function onKey(e: KeyboardEvent) {
            if (e.key !== "Escape" || e.defaultPrevented) return;
            if (!isTopLayer(panelRef.current)) return;
            e.preventDefault();
            onCloseRef.current();
        }
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [isOpen]);

    // The page behind does not scroll while the drawer is open.
    useScrollLock(isOpen);

    function trapTab(e: React.KeyboardEvent<HTMLDivElement>) {
        if (e.key !== "Tab" || !panelRef.current) return;
        const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
        if (items.length === 0) return;
        const first = items[0]!;
        const last = items[items.length - 1]!;
        const active = document.activeElement;
        if (e.shiftKey && (active === first || !panelRef.current.contains(active))) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && active === last) {
            e.preventDefault();
            first.focus();
        }
    }

    if (!mounted || !portalTarget) return null;
    const instant = reducedMotion();

    return createPortal(
        <div className="fixed inset-0" style={{ zIndex: LAYERS.modal }}>
            <div data-window-dim=""
                aria-hidden="true"
                data-testid="settings-drawer-backdrop"
                onClick={() => onCloseRef.current()}
                className={`absolute inset-0 ${instant ? "" : "transition-opacity duration-300"}`}
                style={{ background: "rgba(0, 0, 0, 0.48)", opacity: shown ? 1 : 0 }}
            />
            <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                data-testid="settings-drawer"
                data-window="sm"
                onKeyDown={trapTab}
                className={`absolute inset-y-0 right-0 flex w-full max-w-[512px] flex-col overflow-hidden shadow-2xl ${instant ? "" : "transition-transform duration-300 ease-out"}`}
                style={{
                    background: SURFACE,
                    color: INK,
                    transform: shown ? "translateX(0)" : "translateX(100%)",
                }}
            >
                {/*
                  * The wizard v2 window's head: a grey icon circle, the title,
                  * and a round close on the right, like every dialog the manage
                  * page opens.
                  */}
                <div className="flex shrink-0 items-center gap-4 px-5 pb-4 pt-6 sm:px-6" style={{ borderBottom: `1px solid ${V2_LINE}` }}>
                    <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full" style={{ background: "color-mix(in srgb,var(--mg-ink,#151515) 6%,transparent)", color: "color-mix(in srgb,var(--mg-ink,#151515) 64%,transparent)" }}>
                        <SlidersIcon />
                    </span>
                    <h2
                        id={titleId}
                        className="min-w-0 flex-1 truncate text-[22px] font-bold leading-tight tracking-tight"
                        style={{ color: INK, fontFamily: "var(--heading-font, inherit)" }}
                    >
                        {title ?? t("title")}
                    </h2>
                    <button
                        ref={closeRef}
                        type="button"
                        onClick={() => onCloseRef.current()}
                        aria-label={t("close")}
                        className={`-mr-1.5 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full ${FOCUS_RING}`}
                    >
                        <span className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-[color:var(--mg-well-flat,#f4ede6)] text-zinc-700"><CloseXIcon /></span>
                    </button>
                </div>

                <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-4 py-5 sm:px-6" style={{ background: V2_WASH }}>
                    {note ? (
                        <p data-testid="settings-drawer-note" className="flex items-start gap-2 px-1 text-[12.5px] leading-[18px]" style={{ color: MUTED }}>
                            <span className="mt-[1px] flex shrink-0"><InfoIcon /></span>
                            <span>{note}</span>
                        </p>
                    ) : null}
                    {groups.filter((g) => g.rows.length > 0).map((group) => (
                        <Group key={group.id} group={group} idBase={titleId} />
                    ))}
                </div>
            </div>
        </div>,
        portalTarget,
    );
}

function Group({ group, idBase }: { group: SettingsGroup; idBase: string }) {
    const headingId = `${idBase}-${group.id}`;
    return (
        <section aria-labelledby={headingId} data-testid={`settings-group-${group.id}`} className="flex flex-col gap-2">
            <div className="px-1">
                <h3 id={headingId} className="text-[12.5px] font-medium" style={{ color: V2_LABEL }}>{group.title}</h3>
                {group.helper ? (
                    <p className="mt-0.5 text-[12px] leading-[17px]" style={{ color: MUTED }}>{group.helper}</p>
                ) : null}
                {group.lockedNote ? (
                    <p data-testid="settings-group-locked-note" className="mt-1 flex items-start gap-1.5 text-[12px] leading-[17px]" style={{ color: MUTED }}>
                        <span className="mt-[1px] flex shrink-0"><LockIcon size={13} /></span>
                        <span>{group.lockedNote}</span>
                    </p>
                ) : null}
            </div>
            <div
                data-testid={`settings-card-${group.id}`}
                className="overflow-hidden rounded-[var(--card-radius,18px)] border"
                style={{ background: "var(--mg-paper,#fff)", borderColor: V2_LINE }}
            >
                {group.rows.map((row, i) => <Row key={row.id} row={row} first={i === 0} />)}
            </div>
        </section>
    );
}

function Row({ row, first }: { row: SettingsRow; first: boolean }) {
    const t = useSharedT(SETTINGS_DRAWER_NS);
    const divider: React.CSSProperties = first ? {} : { borderTop: `1px solid ${V2_DIVIDER}` };
    const layout = "flex w-full min-h-[64px] items-center gap-3 px-4 py-2.5 text-left";
    // The glyph sits in a square of the community's colour, as in the wizard.
    const icon = row.icon ? (
        <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px]"
            aria-hidden="true"
            style={{ background: V2_BRAND_WASH, color: V2_BRAND_INK, opacity: row.kind === "action" ? 1 : 0.6 }}
        >
            <RowIcon icon={row.icon} />
        </span>
    ) : null;

    if (row.kind === "action") {
        return (
            <button
                type="button"
                onClick={row.onClick}
                data-testid={`settings-row-${row.id}`}
                className={`${layout} cursor-pointer transition-colors hover:bg-[color-mix(in_srgb,var(--text-color,#18181b)_4%,transparent)] ${FOCUS_RING}`}
                style={{ ...divider, fontFamily: "inherit", color: MUTED }}
            >
                {icon}
                <span className="min-w-0 flex-1 text-[15px] font-semibold" style={{ color: INK }}>{row.label}</span>
                <span className="max-w-[58%] text-right text-[14px] leading-snug" style={{ color: MUTED }}>{row.value}</span>
                <span className="flex shrink-0" style={{ color: V2_LABEL }}><ChevronIcon /></span>
            </button>
        );
    }

    if (row.kind === "locked") {
        return (
            <div data-testid={`settings-row-${row.id}`} data-locked="true" className={layout} style={{ ...divider, color: FAINT }}>
                {icon}
                <span className="min-w-0 flex-1 text-[14px] font-medium" style={{ color: MUTED }}>{row.label}</span>
                <span className="max-w-[58%] text-right text-[13.5px] leading-snug" style={{ color: MUTED }}>{row.value}</span>
                <span className="flex shrink-0" style={{ color: FAINT }}>
                    <LockIcon />
                    <span className="sr-only">{t("locked")}</span>
                </span>
            </div>
        );
    }

    return (
        <div data-testid={`settings-row-${row.id}`} aria-disabled="true" className={layout} style={{ ...divider, color: FAINT }}>
            {icon}
            <span className="min-w-0 flex-1 text-[14px] font-medium" style={{ color: FAINT }}>{row.label}</span>
            <span className="max-w-[58%] text-right text-[13.5px] leading-snug" style={{ color: FAINT }}>{row.value}</span>
        </div>
    );
}
