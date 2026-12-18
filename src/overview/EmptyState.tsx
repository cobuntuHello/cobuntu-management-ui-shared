import type { ReactNode } from "react";

/**
 * The one empty placeholder every manage tab uses (events, products, courses).
 *
 * ── Why a component and not another dashed box ──────────────────────────────
 *
 * Every tab had grown its own: a dashed border here, a centred paragraph
 * there, a bare "No reviews yet" with nothing after it, a button inside one
 * and not the next. Moving between tabs, an empty page changed shape, which
 * reads as parts of the product built by different people rather than as one
 * page with nothing in it yet.
 *
 * ── The look (manage-tabs redesign, option B, picked 2026-11-28) ────────────
 *
 * A calm card in a whisper of the community's brand colour, a brand icon in a
 * white tile, a title and one sentence. Theme tokens only, so it reads in any
 * community's colours and on a dark page.
 *
 * ── What a good one says ────────────────────────────────────────────────────
 *
 *   1. WHAT IS EMPTY, as a fact and not an apology. "Nothing has moved yet",
 *      not "No data available".
 *   2. WHAT WILL FILL IT, in one sentence. This is the line that stops an
 *      empty tab reading as a broken one.
 *
 * No button inside. The tab's action lives in its header (ManageSectionHeader),
 * where it also sits once the tab has content, so it never moves. `action`
 * stays for the few placeholders that are not a tab (an Overview shelf).
 */
export function EmptyState({
    icon,
    title,
    body,
    action,
    bordered = true,
}: {
    /** A 24x24 outline glyph (the *Icon exports below). Defaults to a neutral one. */
    icon?: ReactNode;
    title: string;
    /** What will fill it, or why it is empty. Keep to one sentence. */
    body?: string;
    /** Only for a placeholder that is not a tab; a tab's action goes in its header. */
    action?: ReactNode;
    /**
     * Some hosts already sit inside a bordered card. A second card around
     * this one draws a box in a box, so they turn it off.
     */
    bordered?: boolean;
}) {
    return (
        <div
            data-testid="manage-empty-state"
            // A stable hook for partner stylesheets: only the bordered one is a card.
            data-emui={bordered ? "card" : undefined}
            className={`flex flex-col items-center px-6 py-10 text-center ${bordered ? "rounded-2xl border" : ""}`}
            style={bordered ? {
                background: "color-mix(in srgb, var(--brand-color, #18181b) 3%, var(--bg-color, #fff))",
                borderColor: "color-mix(in srgb, var(--brand-color, #18181b) 11%, var(--bg-color, #fff))",
            } : undefined}
        >
            <span
                className="mb-3 flex h-12 w-12 items-center justify-center rounded-[14px] border"
                style={{
                    background: "var(--bg-color, #fff)",
                    borderColor: "color-mix(in srgb, var(--brand-color, #18181b) 14%, var(--bg-color, #fff))",
                    color: "var(--brand-color, #18181b)",
                    boxShadow: "0 1px 2px color-mix(in srgb, var(--brand-color, #18181b) 8%, transparent)",
                }}
                aria-hidden="true"
            >
                {icon ?? <DefaultIcon />}
            </span>
            <p className="text-[15px] font-semibold" style={{ color: "var(--text-color, #18181b)" }}>{title}</p>
            {body && (
                <p className="mx-auto mt-1 max-w-[46ch] text-[13px] leading-relaxed"
                   style={{ color: "color-mix(in srgb, var(--text-color, #18181b) 60%, transparent)" }}>
                    {body}
                </p>
            )}
            {action && <div className="mt-4 flex justify-center">{action}</div>}
        </div>
    );
}

function Glyph({ children }: { children: ReactNode }) {
    return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
             stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {children}
        </svg>
    );
}

function DefaultIcon() {
    return <Glyph><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18" /></Glyph>;
}

/** A ledger with nothing in it: a receipt, its lines unfilled. */
export function LedgerIcon() {
    return <Glyph><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" /><path d="M8 8h8M8 12h8M8 16h5" /></Glyph>;
}

/** Nowhere selling it: a shopfront. */
export function ShelfIcon() {
    return (
        <Glyph>
            <path d="M3 9h18l-1.5-4.5A1 1 0 0 0 18.55 4H5.45a1 1 0 0 0-.95.5L3 9Z" />
            <path d="M4 9v10a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9" />
            <path d="M9 20v-6h6v6" />
        </Glyph>
    );
}

/** Attendees, buyers. */
export function PeopleIcon() {
    return <Glyph><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></Glyph>;
}

/** Hosts, collaborators: a person with a shield. */
export function HostsIcon() {
    return <Glyph><circle cx="10" cy="7" r="4" /><path d="M2 21v-1a6 6 0 0 1 9-5.2" /><path d="M19 22c2.2-.8 3-2 3-3.5V15l-3-1-3 1v3.5c0 1.5.8 2.7 3 3.5Z" /></Glyph>;
}

/** Referral links. */
export function LinkIcon() {
    return <Glyph><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></Glyph>;
}

/** Reviews. */
export function StarIcon() {
    return <Glyph><path d="M11.5 2.3a.5.5 0 0 1 1 0l2.3 4.7 5.2.8a.5.5 0 0 1 .3.9l-3.8 3.7.9 5.2a.5.5 0 0 1-.8.6L12 15.7l-4.6 2.5a.5.5 0 0 1-.8-.6l.9-5.2-3.8-3.7a.5.5 0 0 1 .3-.9l5.2-.8Z" /></Glyph>;
}

/** Agenda, syllabus dates. */
export function CalendarIcon() {
    return <Glyph><path d="M8 2v4M16 2v4M3 10h18" /><rect x="3" y="4" width="18" height="18" rx="2" /></Glyph>;
}

/** Activity: a pulse. */
export function ActivityIcon() {
    return <Glyph><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></Glyph>;
}

/** Invitations: an envelope. */
export function InviteIcon() {
    return <Glyph><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" /></Glyph>;
}

/** Lessons, a syllabus: an open book. */
export function BookIcon() {
    return <Glyph><path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2Z" /><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7Z" /></Glyph>;
}
