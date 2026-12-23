import { useState } from "react";
import type { ArtifactReferralLink, ArtifactReferralCopy } from "./types";
import { useMoney } from "./money";
import { ManageSectionHeader } from "../ui/ManageSectionHeader";
import { EmptyState, LinkIcon } from "../overview/EmptyState";
import { useSharedT } from "../i18n";

/**
 * The Affiliates tab: the people who share this item's link for a cut of each
 * sale, and what they have earned.
 *
 * ── Why this tab exists at all ──────────────────────────────────────────────
 *
 * An owner wants other people to sell for them WITHOUT giving up the sale. The
 * alternative, letting another community list the item, splits the payout: the
 * owner carries the whole cost of running the thing and sees only the slice
 * sold through their own storefront. An affiliate link keeps one checkout, one
 * merchant and one payout invoice, with the affiliate's cut as a named
 * deduction. That sentence is the empty state, because the distinction is the
 * entire reason to use this and an owner meets it here first.
 *
 * ── Affiliates are PEOPLE, communities are not (28 Nov 2026) ────────────────
 *
 * The tab was called "Referrals" / "Promotores", and Impact Hub Porto's host
 * looked here for PBN, the community that also lists her event. PBN is not an
 * affiliate: it earns its agreed commission on sales made on its own page, and
 * it lives in Overview's listings. So the tab is named for what it is, and
 * when the host passes `onOpenOverview` a closing line says where communities
 * are instead.
 *
 * ── Money in euros, not only percentages ────────────────────────────────────
 *
 * Given the item's price, each row reads "10% · €3.00 per ticket" and the
 * empty state shows a worked example. An owner judges a cut in money; "10%"
 * alone makes them do the sum.
 *
 * ── A link with no code is not a link ───────────────────────────────────────
 *
 * `code` is null until its owner connects Stripe. That is not a loading state
 * and not a formatting problem: there is genuinely nothing to share, because
 * nobody could be paid on it. So a pending row shows no link, no copy control,
 * and says plainly what is missing and whose move it is. The copy button is
 * absent rather than disabled-with-a-tooltip -- a disabled control still reads
 * as "there is a link here, just not for you".
 *
 * ── Status only when it is not the normal state ─────────────────────────────
 *
 * An active link needs no badge: its link and its figures say it works. Only
 * "waiting for Stripe" and "off" are named, as plain text, never a pastel
 * pill (house rule).
 *
 * ── Two money columns, not one ──────────────────────────────────────────────
 *
 * HELD is still inside the refund window (for an event: until the payout the
 * day after it) and can still vanish. PAID has moved. Summing them into
 * "earned" would promise an affiliate money that a refund can still take back,
 * which is exactly the complaint the payout banners elsewhere in this product
 * had to be rewritten to avoid.
 */
export function ManageReferrals({
    links,
    copy,
    currency = "EUR",
    canManage,
    busyId,
    onInvite,
    onDisable,
    onEnable,
    onCopyLink,
    priceCents,
    capacity,
    linkUrlFor,
    onOpenOverview,
}: {
    links: ArtifactReferralLink[];
    copy: ArtifactReferralCopy;
    currency?: string;
    /** False for a viewer who may read the tab but not hand out links. */
    canManage: boolean;
    /** The link currently busy (disabling or re-enabling), so only its own row goes quiet. */
    busyId?: string | null;
    onInvite?: () => void;
    onDisable?: (linkId: string) => void;
    /** Turn a DISABLED link back on. Absent hides the action, same as onDisable. */
    onEnable?: (linkId: string) => void;
    /** Given the link. The host builds the URL and owns clipboard + toast. */
    onCopyLink?: (link: ArtifactReferralLink) => void;
    /**
     * The item's price, so each rate also reads in money ("€3.00 per ticket")
     * and the empty state can show a worked example. Null or absent: rates
     * stay in percent only. For an event, the host passes its ticket price.
     */
    priceCents?: number | null;
    /** An event's total places, shown under "Tickets via affiliates". */
    capacity?: number | null;
    /**
     * The link's full share URL, built by the host on the link's OWN
     * community site (`link.community`), never on whatever site the manage
     * page is open on. Shown under the name, so the owner sees what they share.
     */
    linkUrlFor?: (link: ArtifactReferralLink) => string | null;
    /** Opens the Overview tab, where communities that list the item live. */
    onOpenOverview?: () => void;
}) {
    const [confirmingId, setConfirmingId] = useState<string | null>(null);
    // Every word through the host's translations; `unit` picks the item kind's
    // sentence (tickets, enrolments, purchases) so each language agrees its nouns.
    const t = useSharedT("shared.managementUi.referrals");
    const money = useMoney(currency);
    const unit = copy.unit;

    const live = links.filter((l) => l.status !== "DISABLED");
    const totalSales = live.reduce((s, l) => s + l.sales, 0);
    const totalHeld = live.reduce((s, l) => s + l.earnedHeldCents, 0);
    const totalPaid = live.reduce((s, l) => s + l.earnedPaidCents, 0);
    const price = priceCents != null && priceCents > 0 ? priceCents : null;

    const ink = "var(--text-color, #18181b)";
    const muted = "color-mix(in srgb, var(--text-color, #18181b) 58%, transparent)";
    const line = "color-mix(in srgb, var(--text-color, #18181b) 10%, transparent)";
    const soft = "color-mix(in srgb, var(--text-color, #18181b) 6%, transparent)";
    /*
     * The action lives in the header, beside the title, whether or not a link
     * exists yet -- the same place on every manage tab (ManageSectionHeader).
     * It used to sit INSIDE the empty card and only move up once there were
     * links, so the button jumped.
     */
    const heading = (
        <ManageSectionHeader
            title={t("title")}
            subtitle={t("description", { unit })}
            actions={canManage && onInvite ? (
                <button type="button" data-variant="primary" onClick={onInvite} className={`${btn} text-white`} style={{ background: "var(--brand-color, #18181b)" }}>
                    {t("inviteSomeone")}
                </button>
            ) : undefined}
        />
    );

    const communitiesNote = onOpenOverview ? (
        <p data-testid="referrals-communities-note" className="mt-4 flex items-start gap-2 text-[12.5px] leading-relaxed" style={{ color: muted }}>
            <InfoIcon />
            <span>
                {t("communitiesNote")}{" "}
                <button type="button" data-variant="quiet" onClick={onOpenOverview} className="cursor-pointer font-semibold underline underline-offset-2" style={{ color: ink }}>
                    {t("openOverview")}
                </button>
            </span>
        </p>
    ) : null;

    if (links.length === 0) {
        /*
         * One line under the title. The worked example on the real price says it
         * best; without a price (or for someone who cannot invite) a short line
         * instead. Never an example on a made-up price: that is a promise nobody made.
         */
        const example = canManage && price != null
            ? t("emptyExample", {
                unit,
                pct: formatPct(EXAMPLE_PCT),
                price: money(price),
                amount: money(Math.round(price * EXAMPLE_PCT)),
            })
            : null;
        return (
            <div data-testid="referrals">
                {heading}
                <EmptyState
                    icon={<LinkIcon />}
                    title={t("emptyTitle")}
                    body={canManage ? (example ?? t("emptyBody", { unit })) : t("emptyReadOnly")}
                />
                {communitiesNote}
            </div>
        );
    }

    return (
        <div data-testid="referrals">
            {heading}

            <dl className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat k={t("activeLinks")} v={String(live.filter((l) => l.status === "ACTIVE").length)} sub={t("ofTotal", { count: links.length })} />
                <Stat k={t("referred", { unit })} v={String(totalSales)} sub={capacity ? t("ofPlaces", { count: capacity }) : undefined} />
                <Stat k={t("held")} v={money(totalHeld)} sub={t("heldSub", { unit })} />
                <Stat k={t("paid")} v={money(totalPaid)} />
            </dl>

            <ul data-emui="card" className="overflow-hidden rounded-2xl border" style={{ borderColor: line }}>
                {sortForDisplay(links).map((l, i) => {
                    const pending = l.status === "PENDING_STRIPE";
                    const disabled = l.status === "DISABLED";
                    const name = l.owner.name || l.owner.usertag || t("someone");
                    const pct = formatPct(l.commissionPct);
                    const url = l.code && !disabled && linkUrlFor ? linkUrlFor(l) : null;
                    return (
                        <li key={l.id} data-testid="referral-row" className={`px-4 py-3.5 ${i > 0 ? "border-t" : ""}`} style={{ borderColor: line }}>
                            <div className="flex flex-wrap items-center gap-3">
                                <Avatar person={l.owner} />
                                <div className={`min-w-0 flex-[1_1_220px] ${disabled ? "opacity-55" : ""}`}>
                                    <span className="flex flex-wrap items-baseline gap-x-2">
                                        <span className="text-[14px] font-semibold" style={{ color: ink }}>{name}</span>
                                        <span className="text-[12.5px]" style={{ color: muted }} data-testid="referral-rate">
                                            {/* "10% · €3.00 per ticket" with a price, "10% per ticket" without. */}
                                            {price != null ? (
                                                <>
                                                    <strong className="font-semibold" style={{ color: ink }}>{pct}</strong>
                                                    {" · "}
                                                    {t("perUnitAmount", { unit, amount: money(Math.round(price * l.commissionPct)) })}
                                                </>
                                            ) : t("perUnit", { unit, pct })}
                                            {l.label ? <> · {l.label}</> : null}
                                        </span>
                                    </span>
                                    {url ? (
                                        <span className="mt-1 flex min-w-0 items-center gap-1.5 text-[12px]" style={{ color: muted }} title={url}>
                                            <LinkGlyph />
                                            <span className="truncate" data-testid="referral-url">{shortUrl(url)}</span>
                                        </span>
                                    ) : null}
                                    {pending ? (
                                        <span className="mt-1 flex items-center gap-1.5 text-[12.5px] font-medium" style={{ color: WAITING }}>
                                            <ClockIcon />
                                            {t("statusNotConnected")}
                                        </span>
                                    ) : null}
                                    {disabled ? (
                                        <span className="mt-1 block text-[12.5px] font-medium" style={{ color: muted }}>{t("statusOff")}</span>
                                    ) : null}
                                </div>
                                <div className={`flex gap-4 tabular-nums ${disabled ? "opacity-55" : ""}`}>
                                    <Figure k={t("unitColumn", { unit })} v={pending ? "–" : String(l.sales)} />
                                    <Figure k={t("held")} v={pending ? "–" : money(l.earnedHeldCents)} />
                                    <Figure k={t("paid")} v={pending ? "–" : money(l.earnedPaidCents)} />
                                </div>
                                <div className="ml-auto flex gap-1.5">
                                    {/* No copy control on a pending link. Not disabled: absent. */}
                                    {l.code && !disabled && onCopyLink ? (
                                        <button type="button" data-variant="quiet" className={btnSm} style={{ background: soft, color: ink }} onClick={() => onCopyLink(l)}>
                                            <CopyIcon />
                                            {t("copyLink")}
                                        </button>
                                    ) : null}
                                    {canManage && !disabled && onDisable ? (
                                        confirmingId === l.id ? (
                                            <>
                                                <button type="button" data-variant="danger" className={`${btnSm} text-white`} style={{ background: "#b42318" }}
                                                        disabled={busyId === l.id}
                                                        onClick={() => { setConfirmingId(null); onDisable(l.id); }}>
                                                    {busyId === l.id ? t("turningOff") : t("turnOff")}
                                                </button>
                                                <button type="button" data-variant="quiet" className={btnSm} style={{ color: muted }} onClick={() => setConfirmingId(null)}>
                                                    {t("keep")}
                                                </button>
                                            </>
                                        ) : (
                                            <button type="button" data-variant="quiet" className={btnSm} style={{ color: muted }} onClick={() => setConfirmingId(l.id)}>
                                                {t("turnOff")}
                                            </button>
                                        )
                                    ) : null}
                                    {/* Re-enabling keeps the same row (its rate and history): no confirm step. */}
                                    {canManage && disabled && onEnable ? (
                                        <button type="button" data-variant="quiet" className={btnSm} style={{ background: soft, color: ink }}
                                                disabled={busyId === l.id} onClick={() => onEnable(l.id)}>
                                            {busyId === l.id ? t("turningOn") : t("turnBackOn")}
                                        </button>
                                    ) : null}
                                </div>
                            </div>
                            {pending ? (
                                /* Says whose move it is: nothing is tracked until they connect. */
                                <p className="mt-2 max-w-[68ch] text-[12.5px] leading-relaxed sm:ml-12" style={{ color: muted }}>
                                    {t("linkOffBody", { name })}
                                </p>
                            ) : null}
                            {confirmingId === l.id ? (
                                /* Says what does NOT happen: the money earned stays. */
                                <p className="mt-2 text-[12px] sm:ml-12" style={{ color: muted }}>
                                    {t("turnOffNote", { unit, name })}
                                </p>
                            ) : null}
                        </li>
                    );
                })}
            </ul>
            {communitiesNote}
        </div>
    );
}

/** The rate the empty state's worked example uses. */
const EXAMPLE_PCT = 0.15;

/** Amber ink for "waiting": a warning, not an error, and text rather than a pill. */
const WAITING = "color-mix(in srgb, #b45309 82%, var(--text-color, #18181b))";

/*
 * 44px tall: these are the only controls on a row and a host reaches for them
 * on a phone (house rule on tap targets).
 */
const btn = "inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[var(--button-radius,10px)] px-4 text-[13.5px] font-semibold cursor-pointer";
const btnSm = "inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[var(--button-radius,10px)] px-3 text-[13px] font-semibold cursor-pointer disabled:opacity-50";

/**
 * Best affiliates first: active links by tickets sold, then the ones waiting
 * for Stripe, then the ones turned off. A stable sort, so equal links keep the
 * API's newest-first order.
 */
export function sortForDisplay(links: ArtifactReferralLink[]): ArtifactReferralLink[] {
    const rank = (l: ArtifactReferralLink) => (l.status === "ACTIVE" ? 0 : l.status === "PENDING_STRIPE" ? 1 : 2);
    return links
        .map((l, i) => ({ l, i }))
        .sort((a, b) => rank(a.l) - rank(b.l) || b.l.sales - a.l.sales || a.i - b.i)
        .map(({ l }) => l);
}

/**
 * "https://impact-hub-porto.cobuntu.com/events/food-for-thought-2?ref=K7Q2"
 * reads "impact-hub-porto.cobuntu.com/events/…?ref=K7Q2": the site and the
 * code are what tell two links apart, and an end-truncated URL would cut the
 * code, the one part that differs between rows.
 */
export function shortUrl(url: string): string {
    try {
        const u = new URL(url);
        const segments = u.pathname.split("/").filter(Boolean);
        const path = segments.length > 1 ? `/${segments[0]}/…` : u.pathname.replace(/\/$/, "");
        return `${u.host}${path}${u.search}`;
    } catch {
        return url;
    }
}

function Stat({ k, v, sub }: { k: string; v: string; sub?: string }) {
    return (
        <div data-emui="card" className="rounded-xl px-3 py-2.5" style={{ background: "color-mix(in srgb, var(--text-color, #18181b) 5%, transparent)" }}>
            <dt className="text-[11.5px]" style={{ color: "color-mix(in srgb, var(--text-color, #18181b) 58%, transparent)" }}>{k}</dt>
            <dd className="mt-0.5 text-[17px] font-semibold tabular-nums" style={{ color: "var(--text-color, #18181b)" }}>{v}</dd>
            {sub ? <p className="text-[11px]" style={{ color: "color-mix(in srgb, var(--text-color, #18181b) 42%, transparent)" }}>{sub}</p> : null}
        </div>
    );
}

function Figure({ k, v }: { k: string; v: string }) {
    return (
        <div className="text-right">
            <span className="block text-[11px]" style={{ color: "color-mix(in srgb, var(--text-color, #18181b) 58%, transparent)" }}>{k}</span>
            <span className="text-[13.5px] font-semibold" style={{ color: "var(--text-color, #18181b)" }}>{v}</span>
        </div>
    );
}

/** Initials beat a silhouette for telling two affiliates apart. */
function Avatar({ person }: { person: ArtifactReferralLink["owner"] }) {
    const cls = "h-9 w-9 shrink-0 rounded-full";
    if (person.profileImage) return <img className={`${cls} object-cover`} src={person.profileImage} alt="" />;
    const source = person.name || person.usertag || "";
    const initials = source.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
    return (
        <span className={`${cls} grid place-items-center text-[12.5px] font-semibold`}
              style={{ background: "color-mix(in srgb, var(--brand-color, #c4834f) 18%, transparent)", color: "var(--text-color, #18181b)" }}>
            {initials || "?"}
        </span>
    );
}

const glyph = { width: 14, height: 14, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, "aria-hidden": true } as const;
function LinkGlyph() {
    return <svg {...glyph} className="shrink-0"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" /><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" /></svg>;
}
function ClockIcon() {
    return <svg {...glyph} className="shrink-0"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
}
function CopyIcon() {
    return <svg {...glyph} className="shrink-0"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg>;
}
function InfoIcon() {
    return <svg {...glyph} width={15} height={15} className="mt-0.5 shrink-0"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>;
}

/** 0.085 -> "8.5%", 0.1 -> "10%". Never prints a trailing ".0". */
export function formatPct(fraction: number): string {
    const pct = (fraction ?? 0) * 100;
    return `${Number(pct.toFixed(2))}%`;
}
