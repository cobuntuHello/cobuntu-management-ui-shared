"use client";

/**
 * THE MERGED LISTING PAGE'S PARTS (the listing canvas, boards 13b to 15c,
 * approved 3 Dec 2026; cobuntu-backend-monorepo
 * docs/features/listing-page-merged.md).
 *
 * One page, top to bottom, in TEJÁ's order with the app's money in it:
 *
 *   Banner         option C: the cover sets the colour (blurred, tinted by
 *                  the community's brand), the sharp cover on the right
 *   Tracker        where it is now: Sent, Approved, Selling, Event day
 *                  (a product ends at Selling; a course enrols, then starts)
 *   SummaryStrip   package, sales, add-ons: info, so flat
 *   PackagesTable  every package side by side, what you keep on each
 *   AddonsSection  the community's extras as cards to pick
 *   TermsDeal      what you agreed, how it got here, how to step away
 *   ListingFooter  footer C, "Your listing as one line"
 *   CommunityAsks  the community's seat beside the chat: answer each, Submit
 *
 * Style rules the boards were approved under: one accent (the community's
 * brand colour) marking what is picked, buttons keep their normal design,
 * every card flat with a hairline. No emojis, no em dashes.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Say } from "./copy";
import { initials, money, percent, shortDate } from "./format";
import type { AddonCard, FooterAddons, PlatformMark } from "./addons";
import type { PackagePoint } from "./packagePoints";
import { ICON, Icon, addonIcon } from "./ui";
import { hexToRgb, parseCssColor } from "../../lib/color";
import { INK_GOLD, pickInk, stampAlpha } from "./bannerInk";
import { ListingCover } from "../../covers/ListingCover";
import type { CoverListing } from "../../covers/types";

// ─────────────────────────────────────────────────────────────────────────────
// Icons and the real platform marks
// ─────────────────────────────────────────────────────────────────────────────

export const MICON = {
    tag: "M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82zM7 7h.01",
    coin: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM14.5 9.2A2.8 2.8 0 0 0 12 8c-1.6 0-2.8.9-2.8 2.1 0 2.8 5.6 1.4 5.6 4 0 1.2-1.2 2.1-2.8 2.1a2.9 2.9 0 0 1-2.6-1.3M12 6.5V8M12 16.2v1.3",
    gift: "M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8S10.5 3.5 8 4.2C6 4.8 7 8 12 8zM12 8s1.5-4.5 4-3.8c2 .6 1 3.8-4 3.8z",
    hand: "M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11.5v-7a1.5 1.5 0 0 1 3 0v7M14 11.5V6a1.5 1.5 0 0 1 3 0v8.5a6.5 6.5 0 0 1-6.5 6.5h-.6a6 6 0 0 1-4.6-2.2L3.6 16a1.5 1.5 0 0 1 2.3-1.9L8 16",
    plane: "M21 3L10.2 13.8M21 3l-6.8 18-4-8.2L2 8.8z",
    card: "M2.5 5h19v14h-19zM2.5 10h19M6.5 15h4",
    check: "M5 12.5l4.5 4.5L19 7.5",
    send: "M4 12h13M13 6l6 6-6 6",
    star: "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z",
    ticket: ICON.ticket,
    x: "M6 6l12 12M18 6L6 18",
    up: "M6 15l6-6 6 6",
    chev: "M9 6l6 6-6 6",
    mail: "M3 6h18v12H3zM3 7l9 6 9-6",
    plus: "M12 5v14M5 12h14",
    pause: "M9 6v12M15 6v12",
    clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",
    box: "M3 7.5L12 3l9 4.5v9L12 21l-9-4.5zM3 7.5l9 4.5 9-4.5M12 12v9",
    cap: "M2 9l10-5 10 5-10 5zM6 11v5c3 2.5 9 2.5 12 0v-5",
    alert: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.5V13M12 16.5v.01",
};

const WA_D = "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z";
const LI_D = "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452z";
const FB_D = "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z";
const TT_D = "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z";

const PLATFORM_BG: Record<PlatformMark, string> = {
    whatsapp: "#25D366",
    instagram: "radial-gradient(circle at 30% 107%,#fdf497 0%,#fdf497 5%,#fd5949 45%,#d6249f 60%,#285AEB 90%)",
    linkedin: "#0A66C2",
    facebook: "#1877F2",
    tiktok: "#000",
    email: "var(--cbtl-tint)",
};

/** A platform's own mark, white on its own colour (a newsletter wears the community's). */
export function PlatformBadge({ mark, size = 28 }: { mark: PlatformMark; size?: number }) {
    const g = Math.round(size * 0.6);
    let glyph: ReactNode;
    if (mark === "instagram") {
        glyph = <svg width={g} height={g} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2"><rect x="3" y="3" width="18" height="18" rx="5.5" /><circle cx="12" cy="12" r="4.2" /><circle cx="17.4" cy="6.6" r="1.2" fill="#fff" stroke="none" /></svg>;
    } else if (mark === "email") {
        glyph = <svg width={g} height={g} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round"><path d={MICON.mail} /></svg>;
    } else {
        const d = mark === "whatsapp" ? WA_D : mark === "linkedin" ? LI_D : mark === "facebook" ? FB_D : TT_D;
        glyph = <svg width={g} height={g} viewBox="0 0 24 24"><path fill="#fff" d={d} /></svg>;
    }
    return <span className="cbtm-pm" data-mark={mark} aria-hidden="true" style={{ width: size, height: size, background: PLATFORM_BG[mark] }}>{glyph}</span>;
}

/** An add-on's mark: its platform's, else the icon its name suggests on a soft tile. */
export function AddonMark({ card, size = 28 }: { card: Pick<AddonCard, "mark" | "name">; size?: number }) {
    if (card.mark) return <PlatformBadge mark={card.mark} size={size} />;
    return <span className="cbtm-am" aria-hidden="true" style={{ width: size, height: size }}><Icon d={addonIcon(card.name)} size={Math.round(size * 0.55)} /></span>;
}

/** A community's logo in a frame, or its initials. */
export function CommunityLogo({ name, icon, size = 28 }: { name: string; icon?: string | null; size?: number }) {
    return (
        <span className="cbtm-logo" style={{ width: size, height: size }} aria-hidden="true">
            {icon ? <img src={icon} alt="" /> : <i>{initials(name)}</i>}
        </span>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// Banner, option A: the stamp (board 12c)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The community's logo printed in one ink (bannerInk.ts, stampAlpha), as a
 * data URL. `undefined` while it loads (the stamp's place stays empty, so the
 * logo never flashes in its own colours first); null when it can't be printed
 * (a host that refuses cross-origin reads, a photo used as a logo), and the
 * banner then shows the logo as it is.
 */
function useInkStamp(src: string | null | undefined, ink: string): string | null | undefined {
    const [url, setUrl] = useState<string | null | undefined>(undefined);
    useEffect(() => {
        setUrl(undefined);
        if (!src || typeof document === "undefined") return;
        const rgb = hexToRgb(ink);
        if (!rgb) { setUrl(null); return; }
        let live = true;
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onerror = () => { if (live) setUrl(null); };
        img.onload = () => { if (live) setUrl(printStamp(img, rgb)); };
        img.src = src;
        return () => { live = false; };
    }, [src, ink]);
    return url;
}

/** Draws a loaded logo in one ink; null when it can't be read or printed. */
function printStamp(img: HTMLImageElement, rgb: [number, number, number]): string | null {
    try {
        const scale = Math.min(1, 320 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
        const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        const ctx = c.getContext("2d");
        if (!ctx) return null;
        ctx.drawImage(img, 0, 0, w, h);
        const px = ctx.getImageData(0, 0, w, h);
        const alpha = stampAlpha(px.data, w, h);
        if (!alpha) return null;
        for (let p = 0; p < w * h; p++) {
            px.data[p * 4] = rgb[0]; px.data[p * 4 + 1] = rgb[1]; px.data[p * 4 + 2] = rgb[2]; px.data[p * 4 + 3] = alpha[p];
        }
        ctx.putImageData(px, 0, 0);
        return c.toDataURL("image/png");
    } catch {
        return null; // a tainted canvas (the host sends no CORS header): the logo shows as it is
    }
}

/**
 * The listing's banner, the tejahouse.com way (option A, picked 9 Dec 2026,
 * listing canvas board 12c; bannerInk.ts has the why). The community's brand
 * colour under a paper grain, ONE ink for every word on it, the title in the
 * community's heading font and leading, the date small and tracked, and the
 * community's logo printed in the ink as the stamp. No cover, blur, shadow or
 * tilted card: the cover lives on the item's own page.
 */
export function Banner({ title, badge, badgeTone, countdown, dateLine, foot, community, size = "page" }: {
    title: string;
    badge: string; badgeTone: "live" | "wait" | "paused" | "closed";
    countdown?: string; dateLine?: string; foot: string;
    community: { name: string; icon?: string | null };
    size?: "page" | "drawer";
}) {
    const ref = useRef<HTMLElement | null>(null);
    const [ink, setInk] = useState(INK_GOLD);
    // The ground is a CSS colour (often a var() from the host), so the ink is
    // picked from what the browser actually painted.
    useEffect(() => {
        const el = ref.current;
        if (!el || typeof getComputedStyle === "undefined") return;
        setInk(pickInk(parseCssColor(getComputedStyle(el).backgroundColor)));
    });
    const stamp = useInkStamp(community.icon, ink);
    const hasLogo = !!community.icon;
    return (
        <section ref={ref} className="cbtm-ban" data-size={size} data-bare={hasLogo ? undefined : ""} style={{ "--cbtm-ink": ink } as CSSProperties}>
            <span className="cbtm-ban-grain" aria-hidden="true" />
            <span className="cbtm-ban-text">
                <span className="cbtm-ban-top">
                    <span className="cbtm-ban-badge" data-tone={badgeTone}>
                        {badgeTone === "live" && <Icon d={MICON.check} size={12} stroke={2.6} />}
                        {badge}
                    </span>
                    {countdown && <span className="cbtm-ban-count">{countdown}</span>}
                </span>
                <h1 className="cbtm-ban-title">{title}</h1>
                <span className="cbtm-ban-meta">
                    {dateLine && <span className="cbtm-ban-date">{dateLine}</span>}
                    <span className="cbtm-ban-foot">{foot}</span>
                </span>
            </span>
            {hasLogo && (
                <span className="cbtm-ban-stamp" data-printed={stamp ? "" : undefined}>
                    {stamp !== undefined && <img src={stamp ?? community.icon!} alt={community.name} />}
                </span>
            )}
        </section>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// Where it is now
// ─────────────────────────────────────────────────────────────────────────────

export interface TrackStep { key: string; label: string; sub: string; state: "done" | "now" | "next"; icon: string }

/**
 * The tracker's steps for one listing (boards 13b, 15a, 15b):
 *   event    Sent, Approved, Selling, Event day
 *   product  Sent, Approved, Selling
 *   course   Sent, Approved, Enrolling, Starts
 */
export function trackSteps(say: Say, a: {
    kind: "event" | "product"; course: boolean; status: string | null; isHidden: boolean;
    createdAt: string | null; approvedAt: string | null; packageName: string | null;
    community: string; sold: number; capacity: number | null; startDate: string | null; tz?: string; now: number;
    /** Whom the request waits on when it is not the community: the seller, once the community's own terms are out. */
    waitingOn?: string | null;
}): TrackStep[] {
    const live = a.status === "ACTIVE" || a.status === "PAUSED";
    const closed = a.status === "CANCELLED" || a.status === "REVOKED";
    const closedLabel = a.status === "REVOKED" ? say("stateClosedRevoked") : say("stateClosedWithdrawn");
    const started = !!a.startDate && Date.parse(a.startDate) <= a.now;
    const steps: TrackStep[] = [
        { key: "sent", label: say("mtSent"), sub: shortDate(a.createdAt), state: "done", icon: MICON.send },
    ];
    const approvedDone = live || (closed && !!a.approvedAt);
    steps.push({
        key: "approved", label: say("mtApproved"), icon: MICON.check,
        state: approvedDone ? "done" : "now",
        sub: approvedDone
            ? (a.packageName ? say("mtOn", { name: a.packageName }) : shortDate(a.approvedAt))
            : closed ? closedLabel : say("mtWaiting", { who: a.waitingOn || a.community }),
    });
    const paused = a.status === "PAUSED" || (a.status === "ACTIVE" && a.isHidden);
    const salesSub = a.kind === "event" && !a.course
        ? (a.capacity ? say("mtSoldOf", { sold: a.sold, cap: a.capacity }) : say("mtSold", { sold: a.sold }))
        : a.course
            ? (a.capacity ? say("mtSeatsOf", { sold: a.sold, cap: a.capacity }) : say("mtSeats", { sold: a.sold }))
            : say("mtSold", { sold: a.sold });
    const hasEnd = a.kind === "event" || a.course;
    // An event that has happened, or a course under way, has moved past selling.
    const pastSelling = hasEnd && live && started;
    steps.push({
        key: "selling", label: a.course ? say("mtEnrolling") : say("mtSelling"), icon: a.course ? MICON.cap : a.kind === "event" ? MICON.ticket : MICON.box,
        state: !live ? "next" : pastSelling ? "done" : "now",
        sub: closed && a.approvedAt ? closedLabel : !live ? say("mtAfterApproval") : paused ? say("statePaused") : (pastSelling ? "" : say("mtNow") + " ") + salesSub,
    });
    if (hasEnd) {
        steps.push({
            key: "day", label: a.course ? say("mtStarts") : say("mtEventDay"), icon: MICON.star,
            state: pastSelling ? "now" : "next",
            sub: a.startDate ? shortDate(a.startDate, a.tz) : "",
        });
    }
    return steps;
}

export function Tracker({ say, steps }: { say: Say; steps: TrackStep[] }) {
    return (
        <section className="cbtm-track" aria-label={say("mtWhere")}>
            <span className="cbtm-kicker">{say("mtWhere")}</span>
            <ol className="cbtm-track-row" style={{ gridTemplateColumns: `repeat(${steps.length}, 1fr)` }}>
                {steps.map((s, i) => (
                    <li key={s.key} data-state={s.state} data-last={i === steps.length - 1 ? "" : undefined} aria-current={s.state === "now" ? "step" : undefined}
                        /* --i staggers the entrance: each step pops, then its line draws to the next. */
                        style={{ ["--i" as string]: i } as CSSProperties}>
                        <span className="cbtm-node"><Icon d={s.state === "done" ? MICON.check : s.icon} size={18} stroke={2.2} /></span>
                        <b>{s.label}</b>
                        {s.sub && <small>{s.sub}</small>}
                    </li>
                ))}
            </ol>
        </section>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// The strip under the tracker: information, so flat
// ─────────────────────────────────────────────────────────────────────────────

export function SummaryStrip({ items }: { items: Array<{ key: string; icon: string; label: string; value: string; tone?: "accent" | "amber" | "green" }> }) {
    return (
        <section className="cbtm-strip" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
            {items.map((x) => (
                <span key={x.key} className="cbtm-strip-it">
                    <span className="cbtm-strip-ic" data-tone={x.tone}><Icon d={x.icon} size={17} /></span>
                    <span><small>{x.label}</small><b>{x.value}</b></span>
                </span>
            ))}
        </section>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// A section's heading: a grey icon circle beside the title (its two spark
// marks stay in the markup and are hidden by the stylesheet)
// ─────────────────────────────────────────────────────────────────────────────

export function SectionHead({ icon, title, sub, id }: { icon: string; title: string; sub?: string; id?: string }) {
    return (
        <header className="cbtm-sh" id={id}>
            <span className="cbtm-sh-badge" aria-hidden="true"><Icon d={icon} size={22} stroke={2} /><i /><i /></span>
            <span><h2>{title}</h2>{sub && <p>{sub}</p>}</span>
        </header>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// Packages, side by side
// ─────────────────────────────────────────────────────────────────────────────

export interface PackageColumn {
    id: string; name: string; rate: number; points: PackagePoint[];
    /** What the seller keeps on the cheapest price at this package; null while it loads. */
    keep: number | null;
}

export function PackagesTable({ say, community, unit, cur, columns, currentId, stagedId, onAsk, keepLabel, review }: {
    say: Say; community: string; unit: string; cur: string; columns: PackageColumn[];
    currentId: string | null; stagedId: string | null;
    /** Ask for a package (stage it for the footer); the staged one again unstages it. Absent: no buttons. */
    onAsk?: (id: string | null) => void;
    /** The money row's label: "You keep a ticket" (default) or, for the reviewer, "PBN earns a ticket". */
    keepLabel?: string;
    /**
     * The reviewer's seat (board 17a): today's package says "Their package",
     * the one the requester asked for "They asked for it", and every other
     * "Offer <name>" (staged for the footer, like the requester's ask).
     */
    review?: { askedId: string | null; onOffer?: (id: string | null) => void };
}) {
    const now = columns.find((c) => c.id === currentId) ?? null;
    const row = (label: string, cell: (c: PackageColumn) => ReactNode, key: string) => (
        <div className="cbtm-pt-row" data-row={key} role="row">
            <span className="cbtm-pt-label" role="rowheader">{label}</span>
            {columns.map((c) => (
                <span key={c.id} role="cell" className="cbtm-pt-cell" data-now={c.id === currentId ? "" : undefined} data-staged={c.id === stagedId ? "" : undefined}>{cell(c)}</span>
            ))}
        </div>
    );
    const does = (c: PackageColumn) => c.points.filter((p) => !p.yours).map((p) => p.text);
    const yours = (c: PackageColumn) => c.points.filter((p) => p.yours).map((p) => p.text);
    return (
        <div className="cbtm-pt" role="table" aria-label={say("mpTitle")} style={{ "--cols": String(columns.length) } as CSSProperties}>
            <div className="cbtm-pt-row cbtm-pt-head" role="row">
                <span className="cbtm-pt-label" role="columnheader" />
                {columns.map((c) => (
                    <span key={c.id} role="columnheader" className="cbtm-pt-cell" data-now={c.id === currentId ? "" : undefined} data-staged={c.id === stagedId ? "" : undefined}>
                        <span className="cbtm-pt-ic" aria-hidden="true"><Icon d={c.id === currentId || c.id === stagedId ? MICON.check : MICON.tag} size={15} stroke={c.id === currentId || c.id === stagedId ? 2.4 : 1.8} /></span>
                        <b>{c.name}</b>
                    </span>
                ))}
            </div>
            {row(say("mpTakes", { community }), (c) => <strong className="cbtm-pt-rate">{c.rate === 0 ? "0%" : percent(c.rate)}</strong>, "takes")}
            {row(say("mpDoes", { community }), (c) => does(c).length ? does(c).map((t, i) => <span className="cbtm-pt-pt" key={i}><Icon d={MICON.check} size={13} stroke={2.4} />{t}</span>) : <span className="cbtm-pt-none">{say("mpNothingListed")}</span>, "does")}
            {columns.some((c) => yours(c).length > 0) && row(review ? say("mrTheyDo") : say("mpYouDo"), (c) => yours(c).map((t, i) => <span className="cbtm-pt-pt" data-yours="" key={i}><i aria-hidden="true">–</i>{t}</span>), "you")}
            {row(keepLabel ?? say("mpYouKeep", { unit }), (c) => {
                if (c.keep == null) return <i className="cbtl-ghost" aria-hidden="true" />;
                const diff = now && now.keep != null && c.id !== currentId ? c.keep - now.keep : null;
                return (
                    <span className="cbtm-pt-keep">
                        <b>{money(c.keep, cur)}</b>
                        <small>{diff == null ? (c.id === currentId ? say("mpBeforeVat") : "") : diff === 0 ? say("mpSameAsNow") : diff > 0 ? say("mpMoreThanNow", { amount: money(diff, cur) }) : say("mpLessThanNow", { amount: money(-diff, cur) })}</small>
                    </span>
                );
            }, "keep")}
            {review && row("", (c) => c.id === currentId
                ? <span className="cbtm-pt-yours">{say("mrTheirPackage")}</span>
                : c.id === review.askedId
                    ? <span className="cbtm-pt-yours" data-asked="">{say("mrTheyAsked")}</span>
                    : !review.onOffer ? null
                        : c.id === stagedId
                            ? <button type="button" className="cbtl-hbtn" data-kind="primary" aria-pressed="true" onClick={() => review.onOffer!(null)}><Icon d={MICON.check} size={14} stroke={2.4} />{say("mrOffered")}</button>
                            : <button type="button" className="cbtl-hbtn" onClick={() => review.onOffer!(c.id)}>{say("mrOfferPkg", { name: c.name })}</button>, "ask")}
            {!review && onAsk && row("", (c) => c.id === currentId
                ? <span className="cbtm-pt-yours">{stagedId ? say("mpKeepThis", { name: c.name }) : say("mpYourPackage")}</span>
                : c.id === stagedId
                    ? <button type="button" className="cbtl-hbtn" data-kind="primary" aria-pressed="true" onClick={() => onAsk(null)}><Icon d={MICON.check} size={14} stroke={2.4} />{say("mpAsked")}</button>
                    : <button type="button" className="cbtl-hbtn" onClick={() => onAsk(c.id)}>{say("mpAskFor", { name: c.name })}</button>, "ask")}
        </div>
    );
}

/** No packages: the section keeps its place, ghost columns and one line (board 13f). */
export function PackagesEmpty({ say, community, rateText, onAsk }: { say: Say; community: string; rateText: string | null; onAsk?: () => void }) {
    return (
        <div className="cbtm-empty" data-what="packages">
            <span className="cbtm-empty-ghosts" aria-hidden="true"><i /><i /><i /></span>
            <span className="cbtm-empty-badge" aria-hidden="true"><Icon d={MICON.tag} size={20} /></span>
            <b>{say("mpEmptyTitle", { community })}</b>
            <p>{rateText ? say("mpEmptyRate", { terms: rateText, community }) : say("mpEmptyNoRate", { community })}</p>
            {onAsk && <button type="button" className="cbtl-hbtn" onClick={onAsk}>{say("mpEmptyAsk")}</button>}
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// Add-ons
// ─────────────────────────────────────────────────────────────────────────────

export function AddonCardView({ say, card, cur, community, cover, onToggle, onCancel, onConfirmPrice, delay = 0 }: {
    say: Say; card: AddonCard; cur: string; community: string;
    /** The item's cover: a platform add-on with no photo of its own shows it, framed by the platform. */
    cover: CoverListing | null;
    onToggle?: () => void; onCancel?: () => void; onConfirmPrice?: () => void; delay?: number;
}) {
    const pickable = (card.state === "add" || card.state === "picked") && !!onToggle && card.priceCents != null;
    const price = card.proposedCents ?? card.priceCents;
    const stage = card.image
        ? <img className="cbtm-ao-img" src={card.image} alt="" />
        : card.mark && cover
            ? <span className="cbtm-ao-frame" data-mark={card.mark}><ListingCover listing={cover} /></span>
            : <span className="cbtm-ao-glyph"><AddonMark card={card} size={56} /></span>;
    let action: ReactNode = null;
    if (card.state === "add" || card.state === "picked") {
        action = card.priceCents == null
            ? <span className="cbtm-ao-st">{say("maNeedsGuests")}</span>
            : <span className="cbtl-hbtn cbtm-ao-btn" data-kind={card.state === "picked" ? "primary" : undefined}>
                <Icon d={card.state === "picked" ? MICON.check : MICON.plus} size={14} stroke={2.4} />{card.state === "picked" ? say("maAdded") : say("maAdd")}
            </span>;
    } else if (card.state === "requested") {
        action = (
            <span className="cbtm-ao-st"><b>{say("maSent")}</b><small>{say("maWaiting", { who: community })}</small>
                {onCancel && !card.required && <button type="button" className="cbtm-link" onClick={onCancel}>{say("maCancel")}</button>}
            </span>
        );
    } else if (card.state === "price") {
        action = (
            <span className="cbtm-ao-st"><small>{say("maAsks", { who: community, amount: money(card.proposedCents ?? 0, cur) })}</small>
                {onConfirmPrice && <button type="button" className="cbtl-hbtn" data-kind="primary" onClick={onConfirmPrice}>{say("maConfirmPrice")}</button>}
            </span>
        );
    } else if (card.state === "due" && card.failed && card.payUrl) {
        // Board 16c: the community confirmed it, the card failed. Pay opens
        // Stripe's page (approve it with the bank, or use another card); the
        // page learns it is paid from Stripe, so it opens in a new tab.
        const amount = money(card.dueCents ?? card.priceCents ?? 0, cur);
        action = (
            <span className="cbtm-ao-acts">
                <a className="cbtl-hbtn" data-kind="primary" href={card.payUrl} target="_blank" rel="noopener noreferrer">
                    <Icon d={MICON.card} size={16} stroke={2} />{say("maPay", { amount })}
                </a>
                {onCancel && <button type="button" className="cbtm-link" onClick={onCancel}>{say("maRemoveIt")}</button>}
            </span>
        );
    } else if (card.state === "due") {
        action = <span className="cbtm-ao-st" data-tone={card.failed ? "bad" : undefined}><b>{card.failed ? say("maFailed") : say("maConfirmed")}</b><small>{card.failed ? say("maFailedSub") : say("maCharging")}</small></span>;
    } else if (card.state === "booked") {
        action = <span className="cbtm-ao-st" data-tone="good"><b>{say("maBooked")}</b>{card.paidAt && <small>{say("maPaid", { date: shortDate(card.paidAt), who: community })}</small>}</span>;
    } else if (card.state === "included") {
        action = <span className="cbtm-ao-st" data-tone="good"><b>{say("maIncluded")}</b></span>;
    }
    const payFailed = card.state === "due" && card.failed && !!card.payUrl;
    const body = (
        <>
            <span className="cbtm-ao-stage">{stage}{(card.image || cover) && card.mark && <span className="cbtm-ao-mk"><PlatformBadge mark={card.mark} size={30} /></span>}
                {card.state === "picked" && <span className="cbtm-ao-tick" aria-hidden="true"><Icon d={MICON.check} size={16} stroke={2.6} /></span>}
            </span>
            <span className="cbtm-ao-body">
                <b className="cbtm-ao-name">{card.name}</b>
                {card.description && !payFailed && <span className="cbtm-ao-desc">{card.description}</span>}
                {payFailed && (
                    <span className="cbtm-ao-why" role="alert">
                        <Icon d={MICON.alert} size={18} stroke={2} />
                        <span><b>{say("maFailedWhy", { who: community })}</b>{say("maFailedPayBody", { amount: money(card.dueCents ?? card.priceCents ?? 0, cur) })}</span>
                    </span>
                )}
                <span className="cbtm-ao-foot" data-pay={payFailed ? "" : undefined}>
                    {!payFailed && <span className="cbtm-ao-price">
                        {card.state === "included" ? <b>{say("maIncludedPrice")}</b> : price != null ? <><b>{card.isFromPrice ? say("maFrom", { amount: money(price, cur) }) : money(price, cur)}</b><small>{card.vatCents ? say("maPlusVat") : say("maOnce")}</small></> : null}
                    </span>}
                    {action}
                </span>
            </span>
        </>
    );
    if (pickable) {
        return (
            <button type="button" className="cbtm-ao" data-state={card.state} data-pick="" aria-pressed={card.state === "picked"} onClick={onToggle} style={{ animationDelay: `${delay}ms` }}>
                {body}
            </button>
        );
    }
    return <div className="cbtm-ao" data-state={card.state} data-failed={card.failed ? "" : undefined} style={{ animationDelay: `${delay}ms` }}>{body}</div>;
}

/** No add-ons: a dashed card and its icon circle (board 13f). */
export function AddonsEmpty({ say, community }: { say: Say; community: string }) {
    return (
        <div className="cbtm-empty" data-what="addons">
            <span className="cbtm-empty-cards" aria-hidden="true"><i /><i /><i /></span>
            <span className="cbtm-empty-badge" aria-hidden="true"><Icon d={MICON.gift} size={20} /></span>
            <b>{say("maEmptyTitle", { community })}</b>
            <p>{say("maEmptyBody", { community })}</p>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// Terms: the deal, its story, the way out
// ─────────────────────────────────────────────────────────────────────────────

export interface Fact { icon: string; label: string; value: string }
export interface Moment { icon: string; text: ReactNode; date: string; future?: boolean }

export function TermsDeal({ say, title, headline, since, community, facts, moments }: {
    say: Say; title: string; headline: string; since: string;
    community: { name: string; icon?: string | null }; facts: Fact[]; moments: Moment[];
}) {
    return (
        <div className="cbtm-deal">
            <div className="cbtm-deal-what">
                <span className="cbtm-kicker">{title}</span>
                <span className="cbtm-deal-top">
                    <CommunityLogo name={community.name} icon={community.icon} size={36} />
                    <span><b>{headline}</b>{since && <small>{since}</small>}</span>
                </span>
                <span className="cbtm-facts">
                    {facts.map((f) => (
                        <span key={f.label} className="cbtm-fact"><span className="cbtm-fact-ic"><Icon d={f.icon} size={15} /></span><span><small>{f.label}</small><b>{f.value}</b></span></span>
                    ))}
                </span>
            </div>
            <div className="cbtm-deal-how">
                <span className="cbtm-kicker">{say("mtHow")}</span>
                <ol className="cbtm-tl">
                    {moments.map((m, i) => (
                        <li key={i} data-future={m.future ? "" : undefined}>
                            <span className="cbtm-tl-ic"><Icon d={m.icon} size={15} stroke={2} /></span>
                            <span><span className="cbtm-tl-text">{m.text}</span><small>{m.date}</small></span>
                        </li>
                    ))}
                </ol>
            </div>
        </div>
    );
}

export function StepAway({ say, moves }: { say: Say; moves: Array<{ id: string; label: string; danger?: boolean; onClick: () => void }> }) {
    if (moves.length === 0) return null;
    return (
        <p className="cbtm-away">
            <span><b>{say("mtAwayTitle")}</b> {say("mtAwayBody")}</span>
            <span className="cbtm-away-links">
                {moves.map((m) => <button key={m.id} type="button" className="cbtm-link" data-danger={m.danger ? "" : undefined} onClick={m.onClick}>{m.label}</button>)}
            </span>
        </p>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// Footer C: your listing as one line
// ─────────────────────────────────────────────────────────────────────────────

export function ListingFooter({ say, community, pkg, addons, cur, total, hasPayment, newTerms, onPackage, onRemove, onChat, onSubmit, busy, label, due = [], onDue }: {
    say: Say; community: { name: string; icon?: string | null };
    /** The package token: what it is on, and the package asked for when the terms change. Null: no package token. */
    pkg: { name: string; rate: string; asked?: { name: string; rate: string } | null } | null;
    addons: FooterAddons; cur: string; total: number; hasPayment: boolean; newTerms: boolean;
    onPackage?: () => void; onRemove: (addonId: string) => void;
    /** The listing's chat; absent when the community has chat off (no button at all). */
    onChat?: () => void;
    onSubmit: () => void; busy?: boolean;
    /** The bar's kicker: "Your listing", or TEJÁ's "Your booking". */
    label?: string;
    /**
     * Confirmed add-ons whose charge failed, each with Stripe's page
     * (paymentsDue, board 16c). The bar says "Payment needed"; with nothing
     * else to send, Pay (the first one's page) takes Submit's place.
     */
    due?: AddonCard[];
    /** The "Payment needed" token: show the add-on on the page. */
    onDue?: () => void;
}) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => { if (addons.kind !== "many") setOpen(false); }, [addons.kind]);
    useEffect(() => {
        if (!open) return;
        const away = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
        const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
        document.addEventListener("mousedown", away);
        document.addEventListener("keydown", esc);
        return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
    }, [open]);
    const nothing = addons.kind === "none" && !newTerms;
    const pay = nothing && due.length > 0 ? due[0] : null;
    const payAmount = pay ? money(pay.dueCents ?? pay.priceCents ?? 0, cur) : "";
    return (
        <div className="cbtm-foot" ref={ref} role="region" aria-label={label ?? say("mfYourListing")}>
            {open && addons.kind === "many" && (
                <div className="cbtm-pop" role="dialog" aria-label={say("mfCount", { count: addons.count })}>
                    <span className="cbtm-pop-head"><b>{say("mfCount", { count: addons.count })}</b><small>{say("mfWhen", { amount: money(addons.total, cur), who: community.name })}</small></span>
                    <ul>
                        {addons.cards.map((c) => (
                            <li key={c.addonId}>
                                <AddonMark card={c} size={28} /><span>{c.name}</span><b>{money(c.priceCents ?? 0, cur)}</b>
                                <button type="button" className="cbtm-x" aria-label={say("mfRemove", { name: c.name })} onClick={() => onRemove(c.addonId)}><Icon d={MICON.x} size={16} stroke={2} /></button>
                            </li>
                        ))}
                    </ul>
                    <span className="cbtm-pop-foot">{say("mfChargedIf", { who: community.name })}</span>
                </div>
            )}
            <span className="cbtm-foot-k">{label ?? say("mfYourListing")}</span>
            <span className="cbtm-foot-toks">
                {pkg && (
                    <button type="button" className="cbtm-tok" data-chg={pkg.asked ? "" : undefined} onClick={onPackage} disabled={!onPackage}
                        aria-label={pkg.asked ? say("mfPkgChanged", { from: pkg.name, to: pkg.asked.name }) : say("mfPkg", { name: pkg.name })}>
                        <CommunityLogo name={community.name} icon={community.icon} size={26} />
                        {pkg.asked ? <><s>{pkg.name}</s><b>{pkg.asked.name}</b><small>{pkg.asked.rate}</small></> : <><b>{pkg.name}</b><small>{pkg.rate}</small></>}
                        {onPackage && <Icon d={MICON.chev} size={13} stroke={2} />}
                    </button>
                )}
                {due.length > 0 && (
                    <button type="button" className="cbtm-tok" data-due="" onClick={onDue} disabled={!onDue}>
                        <AddonMark card={due[0]} size={26} />
                        <b>{due.length === 1 ? say("msUnpaid") : say("mfPaysNeeded", { count: due.length })}</b>
                        <span className="cbtm-dot" aria-hidden="true" />
                    </button>
                )}
                {addons.kind !== "none" && <span className="cbtm-plus" aria-hidden="true">+</span>}
                {addons.kind === "one" && (
                    <button type="button" className="cbtm-tok" onClick={() => onRemove(addons.card.addonId)} aria-label={say("mfRemove", { name: addons.card.name })}>
                        <AddonMark card={addons.card} size={26} /><b>{addons.card.name}</b><small>{money(addons.card.priceCents ?? 0, cur)}</small>
                        <Icon d={MICON.x} size={13} stroke={2} />
                    </button>
                )}
                {addons.kind === "many" && (
                    <button type="button" className="cbtm-tok" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
                        <span className="cbtm-marks">{addons.marks.map((c) => <AddonMark key={c.addonId} card={c} size={26} />)}</span>
                        <b>{say("mfCount", { count: addons.count })}</b><small>{money(addons.total, cur)}</small>
                        <Icon d={MICON.up} size={13} stroke={2} />
                    </button>
                )}
            </span>
            <span className="cbtm-foot-end">
                {onChat && (
                    <button type="button" className="cbtm-chat" onClick={onChat} aria-label={say("mfWrite", { who: community.name })} title={say("mfWrite", { who: community.name })}>
                        <Icon d={MICON.plane} size={18} stroke={2} />
                    </button>
                )}
                {!nothing && (
                    <span className="cbtm-total">
                        {hasPayment ? <b>{money(total, cur)}</b> : <b>{say("mfNewTerms")}</b>}
                        <small>{hasPayment ? say("mfWhenShort", { who: community.name }) : say("mfDecides", { who: community.name })}</small>
                    </span>
                )}
                {pay ? (
                    <>
                        <span className="cbtm-total" data-due=""><b>{payAmount}</b><small>{say("mfToPay")}</small></span>
                        <a className="cbtm-submit" href={pay.payUrl!} target="_blank" rel="noopener noreferrer">
                            <Icon d={MICON.card} size={18} stroke={2} />{say("maPay", { amount: payAmount })}
                        </a>
                    </>
                ) : (
                    <button type="button" className="cbtm-submit" onClick={onSubmit} disabled={nothing || busy}>
                        <Icon d={hasPayment ? MICON.card : MICON.check} size={18} stroke={2} />{say("mfSubmit")}
                    </button>
                )}
            </span>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// The community's seat: answer each ask, then Submit (board 15c)
// ─────────────────────────────────────────────────────────────────────────────

export type AnswerChoice = "yes" | "no";

export function ChoicePair({ yes, no, value, onPick }: { yes: string; no: string; value: AnswerChoice | null; onPick: (v: AnswerChoice) => void }) {
    return (
        <span className="cbtm-ch" role="radiogroup">
            {(["yes", "no"] as const).map((v) => (
                <button key={v} type="button" role="radio" aria-checked={value === v} className="cbtm-ch-b" onClick={() => onPick(v)}>
                    {value === v && <Icon d={MICON.check} size={15} stroke={2.4} />}{v === "yes" ? yes : no}
                </button>
            ))}
        </span>
    );
}

export function TermsAsk({ say, nowName, nowRate, nowCut, askName, askRate, askCut, detail, value, onPick }: {
    say: Say; nowName: string; nowRate: string; nowCut: string; askName: string; askRate: string; askCut: string; detail?: string;
    value: AnswerChoice | null; onPick: (v: AnswerChoice) => void;
}) {
    return (
        <div className="cbtm-rq">
            <span className="cbtm-kicker">{say("mcNewTerms")}</span>
            <b className="cbtm-rq-title">{say("mcInstead", { ask: askName, now: nowName })}</b>
            <span className="cbtm-rq-cmp">
                <span><small>{say("mcNow", { name: nowName })}</small><b>{nowRate}</b><small>{nowCut}</small></span>
                <Icon d={MICON.send} size={15} />
                <span><small>{askName}</small><b>{askRate}</b><small>{askCut}</small></span>
            </span>
            {detail && <p>{detail}</p>}
            <ChoicePair yes={say("mcAccept", { name: askName })} no={say("mcKeep", { name: nowName })} value={value} onPick={onPick} />
        </div>
    );
}

export function AddonAsk({ say, card, cur, cover, value, onPick }: {
    say: Say; card: AddonCard; cur: string; cover: CoverListing | null; value: AnswerChoice | null; onPick: (v: AnswerChoice) => void;
}) {
    return (
        <div className="cbtm-rq" data-addon="">
            <span className="cbtm-rq-stage">
                {card.image ? <img src={card.image} alt="" /> : card.mark && cover ? <span className="cbtm-ao-frame" data-mark={card.mark}><ListingCover listing={cover} /></span> : <AddonMark card={card} size={44} />}
            </span>
            <span className="cbtm-kicker">{say("mcAddon", { amount: money(card.priceCents ?? 0, cur) })}</span>
            <b className="cbtm-rq-title">{card.name}</b>
            <p>{say("mcAddonBody")}</p>
            <ChoicePair yes={say("mcConfirm")} no={say("mcDecline")} value={value} onPick={onPick} />
        </div>
    );
}

export function AnswerFooter({ say, tokens, gain, seller, onSubmit, busy, ready, page }: {
    say: Say; tokens: Array<{ key: string; label: string; mark?: ReactNode; extra?: string; yes: boolean }>;
    gain: string | null; seller: string; onSubmit: () => void; busy?: boolean; ready: boolean;
    /** On the reviewer's full page: sticky at the bottom of the viewport, not the end of the page. */
    page?: boolean;
}) {
    return (
        <div className="cbtm-afoot" role="region" aria-label={say("mcYourAnswer")} data-page={page ? "" : undefined}>
            <span className="cbtm-kicker">{say("mcYourAnswer")}</span>
            <span className="cbtm-foot-toks">
                {tokens.map((t) => (
                    <span key={t.key} className="cbtm-tok" data-no={t.yes ? undefined : ""}>
                        {t.mark ?? <span className="cbtm-tok-ck"><Icon d={t.yes ? MICON.check : MICON.x} size={13} stroke={2.6} /></span>}
                        <b>{t.label}</b>{t.extra && <small>{t.extra}</small>}
                    </span>
                ))}
            </span>
            <span className="cbtm-afoot-end">
                <span>{gain && <b>{gain}</b>}<small>{say("mcSees", { who: seller })}</small></span>
                <button type="button" className="cbtm-submit" onClick={onSubmit} disabled={!ready || busy}><Icon d={MICON.check} size={18} stroke={2} />{say("mfSubmit")}</button>
            </span>
        </div>
    );
}

/**
 * The community's seat: add-ons it confirmed whose charge failed (board 16c).
 * Nothing to do but wait for the seller, so no choice and no button.
 */
export function WaitingPayment({ say, cards, cur, seller }: { say: Say; cards: AddonCard[]; cur: string; seller: string }) {
    if (cards.length === 0) return null;
    return (
        <section className="cbtm-wait" aria-label={say("mcWaitTitle")}>
            <span className="cbtm-kicker">{say("mcWaitTitle")}</span>
            {cards.map((c) => (
                <span key={c.selectionId ?? c.addonId} className="cbtm-wait-row">
                    <AddonMark card={c} size={34} />
                    <span>
                        <b>{c.name}</b>
                        <small><Icon d={MICON.clock} size={14} stroke={2} />{c.decidedAt ? say("mcWaitPay", { date: shortDate(c.decidedAt), who: seller }) : say("mcWaitPayNoDate", { who: seller })}</small>
                    </span>
                    <b className="cbtm-wait-amt">{money(c.priceCents ?? 0, cur)}</b>
                </span>
            ))}
            <p>{say("mcWaitNote", { who: seller })}</p>
        </section>
    );
}

export function EarnStrip({ say, community, items }: { say: Say; community: string; items: Array<{ label: string; value: string }> }) {
    return (
        <section className="cbtm-ern" aria-label={say("mcEarns", { community })}>
            <span className="cbtm-kicker">{say("mcEarns", { community })}</span>
            <span className="cbtm-ern-row">{items.map((x) => <span key={x.label}><small>{x.label}</small><b>{x.value}</b></span>)}</span>
        </section>
    );
}
