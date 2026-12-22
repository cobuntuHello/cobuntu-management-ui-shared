import type { ReactNode } from "react";
import type { EventExtras, OverviewListing, OverviewStats } from "./types";
import { conversion, converted, delta, formatCount, formatMoney, formatPercent, isSellable, recentWindows } from "./format";
import { EventPayoutsCard } from "./EventPayoutsCard";
import { NextStep } from "./NextStep";
import { StatsStrip } from "./StatsStrip";
import { TicketSalesChart } from "./TicketSalesChart";
import { defaultTranslate } from "../listings/copy";
import { useLocale } from "../i18n/locale";

/**
 * The manage page's first tab: how this is doing, and whether it can be sold.
 *
 * ── What this replaced ──────────────────────────────────────────────────────
 *
 * A tab called Overview that was the EDIT STACK — Name, Price, Category, each
 * opening a modal. Opening a product answered a question nobody arrived with.
 * The editing now lives in its own Details tab; this says how the thing is
 * doing.
 *
 * ── Two rules this file exists to keep ──────────────────────────────────────
 *
 * 1. MONEY IS NOT ONE NUMBER. Held is not spendable and paid is already gone.
 *    A single "earnings" figure invites a seller to expect a transfer that has
 *    not happened, which is exactly what six ticket sales produced: EUR 24.72
 *    earned, EUR 0 received, and no screen saying so.
 *
 * 2. LISTINGS ARE THE POINT. Nothing can be bought without one, so the state
 *    that matters most is "created, and on no shelf anywhere". It is said
 *    plainly rather than left to be inferred from zeroes.
 *
 * Presentational: the caller fetches and passes `stats`. That keeps this one
 * component for two domains and two apps, and keeps the fetching where the auth
 * already is.
 */

type T = (key: string, vars?: Record<string, string | number>) => string;

export interface ManageOverviewProps {
    stats: OverviewStats;
    /** Event-only figures. Ignored for a product. */
    extras?: EventExtras;
    /**
     * Where a listing row goes when pressed. The Overview no longer draws the
     * listings (they live on the Communities tab since 8 Dec 2026); kept so
     * hosts that pass it keep compiling.
     */
    listingHref: (listing: OverviewListing) => string;
    /** Offered when nothing is listed anywhere. */
    onSelfList?: () => void;
    /**
     * Opens the host's publish flow. Shown on the next-step card only for an
     * event that was never published (`stats.everPublished === false`); a
     * product has no publish step, so it is never offered there.
     */
    onPublish?: () => void;
    /** A course reads "Students" where a product reads "Sales". Courses are products. */
    itemType?: "course";
    /*
     * There is deliberately no shelf control here. Taking a listing off the
     * shelf lives on the listing's own page, where the terms and the
     * consequences sit beside the act. A summary row is the wrong place to put
     * a press that takes a live listing down.
     */
    t: T;
    /**
     * The locale money, counts and dates are printed in. Omitted: the host's
     * (`shared.managementUi.locale` through ManagementCopyProvider), so a
     * Portuguese reader sees "0,00 €"; en-GB when the host gives none.
     */
    locale?: string;
    /** Rendered under the listings; the host owns any further actions. */
    footer?: ReactNode;
    /**
     * The community whose site this is, and how to ask it to carry the item.
     * Offered while nothing carries it yet: the one action an uncarried
     * listing needs. Carrying it in more communities is the Communities tab's.
     */
    requestOn?: {
        name: string;
        /** This community's tag, to tell whether it already carries the item.
         *  Without it a Premium seller is never offered a second community:
         *  the page cannot rule out asking a community that already has it. */
        communityTag?: string;
        onRequest: () => void;
        pending?: boolean;
    };
    /**
     * Where to connect Stripe for the account the money lands in: the owning
     * person's ("user") or the owning community's ("community"). Return null
     * when this app cannot take the viewer there; the money card then shows
     * the missing account without a button. Shown only to the viewer who can
     * act on it: the owner for a person's item, a leader (or staff) for a
     * community's.
     */
    connectStripeHref?: (scope: "user" | "community") => string | null | undefined;
    /**
     * Where Cobuntu Premium is bought. The host passes it only to a viewer who
     * is not Premium (and only where Premium is offered); the event Overview
     * then offers it on a member's own event that paid Cobuntu a fee.
     */
    premiumHref?: string | null;
    /** Opens the Share dialog, from the sales chart before the first sale. */
    onShare?: () => void;
    /**
     * Opens the Communities tab, from the sales chart's "See each community".
     * Omitted, the link is not shown.
     */
    onSeeCommunities?: () => void;
    /**
     * Draw the platform fee and Stripe's card fee as one line (their sum),
     * labelled by `overviewCobuntuFees`, and no separate card-processing line.
     * For a partner site whose copy calls the pair "Payment processing" and
     * never names the platform. Totals are unchanged. Default false: the
     * Cobuntu apps keep the two lines.
     */
    mergeProcessingFees?: boolean;
}

/** A signed change, or nothing at all when there is no baseline to compare to. */
function Delta({ pct, t, locale }: { pct: number | null; t: T; locale: string }) {
    if (pct === null) return null;
    const up = pct >= 0;
    return (
        <span className={`font-semibold ${up ? "text-emerald-700" : "text-zinc-500"}`}>
            {up ? "↑" : "↓"} {formatPercent(Math.abs(Math.round(pct)), locale, 0)}{" "}
            <span className="font-normal text-zinc-500">{t("overviewVsPrevious")}</span>
        </span>
    );
}

export function ManageOverview({
    stats, extras, listingHref, onSelfList, onPublish, itemType,
    t: hostT, locale: localeProp, footer, requestOn, connectStripeHref, onSeeCommunities, premiumHref, onShare,
    mergeProcessingFees = false,
}: ManageOverviewProps) {
    /*
     * The host's translator, falling back to this package's English for a key
     * the host does not carry yet (next-intl hands back the key, sometimes
     * namespaced). New copy then reads as English, never as "overviewChartTitle".
     */
    const t: T = (key, vars) => {
        const r = hostT(key, vars);
        return r === key || r.endsWith(`.${key}`) ? defaultTranslate(key, vars) : r;
    };
    /*
     * The READER's locale. The community app passes no `locale`, so this used
     * to print en-GB inside a Portuguese page: "A COMUNIDADE FICA COM €0.00",
     * "de €0.00 recebidos" (Impact Hub Porto, 29 Nov 2026).
     */
    const locale = useLocale(localeProp);
    /*
     * Tolerant of a partial read (an older or failing backend, a test double):
     * a missing list is empty, missing views are none. Without this one absent
     * `listings` threw inside render and took the whole manage page down.
     */
    const money = stats.money ?? { net: 0, gross: 0, held: 0, due: 0, paid: 0, nextPayoutAt: null, currency: "EUR" };
    const views = stats.views ?? { total: 0, unattributed: 0 };
    const listings = stats.listings ?? [];
    const weekly = stats.weekly ?? [];
    const isEvent = stats.kind === "event";
    /* A product or a course: which wording the chart, cards and payouts use. */
    const item: "product" | "course" | undefined = isEvent ? undefined : itemType === "course" ? "course" : "product";
    const sellable = isSellable(stats);
    const role = stats.viewerRole;
    const isCarrier = role === "carrier";

    /*
     * The Connect Stripe button goes to whoever the money lands with, and only
     * for the viewer who can connect it: the owner of a person's item; a
     * leader, the owner or staff for a community's. An older backend that
     * names no role leaves it to the host.
     */
    const stripeScope: "user" | "community" = stats.destination?.scope ?? (stats.ownership === "member" ? "user" : "community");
    const mayConnect = !role
        || (stripeScope === "user" ? role === "owner" : role === "community-leader" || role === "owner" || role === "admin");
    const stripeHref = mayConnect && connectStripeHref ? connectStripeHref(stripeScope) ?? null : null;

    const soldWindow = recentWindows(weekly, "sold");
    const viewWindow = recentWindows(weekly, "views");

    const cash = (n: number) => formatMoney(n, money.currency, locale);

    const viewsDelta = <Delta pct={delta(viewWindow.current, viewWindow.previous)} t={t} locale={locale} />;

    /*
     * ── ONE OVERVIEW FOR EVENTS, PRODUCTS AND COURSES ────────────────────────
     *
     * The figures as cards and the sales chart, with the payouts card beside
     * it. Products and courses used to open on an earnings hero, a strip, a
     * by-community chart and the listings table; on 8 Dec 2026 they took the
     * event layout exactly, so the three manage pages read as one product. What
     * moved:
     *   - the per-community table and chart to the Communities tab;
     *   - the earnings hero and the ring of who takes what gave way to one
     *     payouts card beside the chart (EventPayoutsCard).
     * The request to be carried here stays while nobody carries it, since
     * that is the one action an uncarried listing needs.
     *
     * An event shows Attending AND Tickets sold, because they are two questions
     * that routinely disagree: Attending counts everyone in the room (paid,
     * free, added by hand, the hosts), Tickets sold counts tickets that produced
     * money. A product has no attendance: one figure, Sales (Students for a
     * course), with its stock position when the variants are capped.
     */
    const given = stats.given;
    const communities = listings.filter((l) => l.status === "ACTIVE" || l.status === "PAUSED").length;
    /*
     * CONVERSION: of the people who opened a community's page for it, how many
     * signed up (an event, free or paid) or bought (a product, a course).
     *
     * Read from the listings, not from `views.total`, because only a listing
     * knows both halves. Unattributed views (a product's purchasers coming
     * back, event views from before the community column) have no sign-ups
     * to set against them, so dividing by the total would understate it; and a
     * hand-added guest never saw the page, so `going` would overstate it. The
     * same rate the Communities tab shows per row, summed.
     *
     * Null while nobody has looked: "0%" would claim people looked and left.
     */
    /*
     * TICKETS SOON (backend docs/features/tickets-soon.md): while an event's
     * sign-up has not opened, nobody can be going or signed up, so three cells
     * answer the question that matters then: how many asked to be told
     * (Interested, in Attending's place), a Sign-ups cell that says why it is
     * empty, and Conversion as the share of visitors who joined the list.
     */
    const signupClosed = isEvent && extras?.interested !== undefined;
    const rate = signupClosed
        ? conversion(extras!.interested!, listings.reduce((n, l) => n + (l.views ?? 0), 0))
        : conversion(
            listings.reduce((n, l) => n + converted(l), 0),
            listings.reduce((n, l) => n + (l.views ?? 0), 0),
        );
    const soldSub = given
        ? t("overviewPlusGiven", { count: formatCount(given, locale) })
        : t("overviewInLastWeeks", { count: soldWindow.current });
    /*
     * LUMA ON TOP: the headline is everything the event sold, the line under it
     * says where. Amounts are only added when both are in one currency.
     */
    const luma = isEvent ? stats.fromLuma : undefined;
    const lumaGross = luma?.gross ?? null;
    const sameCurrency = !luma?.currency || luma.currency.toUpperCase() === money.currency.toUpperCase();
    const split = (cobuntu: string, onLuma: string) => t("overviewSplitLuma", { cobuntu, luma: onLuma });
    const earnings = !luma || !lumaGross
        ? { value: cash(money.gross), sub: t("overviewGrossSub") }
        : sameCurrency
            ? { value: cash(money.gross + lumaGross), sub: split(cash(money.gross), cash(lumaGross)) }
            : { value: cash(money.gross), sub: t("overviewPlusLuma", { luma: formatMoney(lumaGross, luma.currency!.toUpperCase(), locale) }) };
    const cells = [
        {
            icon: "views" as const,
            label: t("overviewPageViews"),
            value: formatCount(views.total, locale),
            sub: communities > 1 ? t("overviewFromCommunities", { count: communities }) : viewsDelta,
        },
        ...(isEvent
            ? [
                ...(signupClosed
                    ? [{
                        icon: "attending" as const,
                        label: t("overviewInterested"),
                        value: formatCount(extras!.interested!, locale),
                        sub: t("overviewInterestedSub"),
                    }]
                    : extras?.going !== undefined
                    ? [{
                        icon: "attending" as const,
                        label: t("overviewAttending"),
                        value: formatCount(extras.going, locale),
                        sub: extras.capacity ? t("overviewOfCapacity", { capacity: formatCount(extras.capacity, locale) }) : t("overviewAttendingSub"),
                    }]
                    : []),
                /*
                 * SIGN-UPS when the backend sends them (Dec 2026): everyone who
                 * signed up through a page, free or paid, with the paid ones
                 * beside it. "Tickets sold: 0" over a free event's 64 sign-ups
                 * read as nobody coming. An older backend keeps paid tickets.
                 */
                signupClosed
                    ? {
                        icon: "tickets" as const,
                        label: t("overviewSignups"),
                        value: formatCount(stats.signups ?? stats.sold, locale),
                        sub: t("overviewSignupNotOpen"),
                    }
                    : stats.signups !== undefined
                    ? {
                        icon: "tickets" as const,
                        label: t("overviewSignups"),
                        value: formatCount(stats.signups + (luma?.tickets ?? 0), locale),
                        sub: luma?.tickets
                            ? split(formatCount(stats.signups, locale), formatCount(luma.tickets, locale))
                            : stats.sold > 0
                                ? t("overviewSignupsPaid", { count: formatCount(stats.sold, locale) })
                                : given ? t("overviewPlusGiven", { count: formatCount(given, locale) }) : undefined,
                    }
                    : { icon: "tickets" as const, label: t("overviewTicketsSold"), value: formatCount(stats.sold, locale), sub: soldSub },
            ]
            : [{
                icon: item === "course" ? "attending" as const : "sold" as const,
                label: item === "course" ? t("overviewStudents") : t("overviewSales"),
                value: formatCount(stats.sold, locale),
                sub: extras?.capacity ? t("overviewOfStock", { capacity: formatCount(extras.capacity, locale) }) : soldSub,
            }]),
        {
            icon: "conversion" as const,
            label: t("overviewConversionRate"),
            value: rate == null ? "\u2013" : formatPercent(rate, locale, rate < 10 ? 1 : 0),
            sub: rate == null
                ? t("overviewNoViewsYet")
                : t(signupClosed ? "overviewConvertedJoinedList" : isEvent ? "overviewConvertedSignedUp" : item === "course" ? "overviewConvertedEnrolled" : "overviewConvertedBought"),
        },
        { icon: "earnings" as const, label: t("overviewGrossEarnings"), ...earnings },
    ];
    /*
     * Getting paid, beside the chart (the 50/50 row): the payouts card once
     * Stripe is connected, or the card that asks to connect it. Not for a
     * carrier (the money is not theirs) and not on a backend that names no
     * destination, where the chart keeps the whole row.
     */
    const dest = stats.destination;
    const payee = stats.ownership === "member" ? null : stats.owner?.name?.trim() || null;
    const payouts = !isCarrier && dest ? (
        <EventPayoutsCard
            money={money}
            destination={dest}
            payee={payee}
            connectStripeHref={dest.connected ? null : stripeHref}
            // Premium is a person's plan: only on a member's own item, to its owner.
            premiumHref={stats.ownership === "member" && (!role || role === "owner") ? premiumHref ?? null : null}
            item={item}
            mergeProcessingFees={mergeProcessingFees}
            t={t}
            cash={cash}
            locale={locale}
        />
    ) : null;
    // A flex gap, not space-y: space-y spaces children with margins, and the
    // KPI cards' <dl> resets its own margin (m-0), which glued the cards to
    // the chart below them.
    return (
        <div className="flex flex-col gap-5">
            {/*
              * NOT SELLABLE leads, because it makes every number below it moot.
              * Zeroes across a dashboard read as "no sales"; the truth is that
              * there is nowhere to buy it. See NextStep for the reasons.
              */}
            {!sellable && <NextStep stats={stats} isEvent={isEvent} t={t} onSelfList={onSelfList} onPublish={onPublish} />}
            <StatsStrip look="cards" cells={cells} />
            <div className={payouts ? "grid grid-cols-1 gap-5 md:grid-cols-2" : undefined}>
                <TicketSalesChart stats={stats} extras={extras} item={item} t={t} locale={locale} cash={cash} onSeeCommunities={onSeeCommunities} onShare={onShare} />
                {payouts}
            </div>
            {requestOn && listings.length === 0 ? (
                <div data-emui="card" className="rounded-[14px] border border-black/[.08] bg-white p-4">
                    <p className="text-[14px] font-semibold text-zinc-900">{t("overviewNotCarriedTitle")}</p>
                    <p className="mt-0.5 text-[13px] text-zinc-600">{t("overviewNotCarriedBody", { community: requestOn.name })}</p>
                    <button
                        type="button"
                        data-variant="primary"
                        disabled={requestOn.pending}
                        onClick={requestOn.onRequest}
                        className="mt-3 min-h-11 cursor-pointer rounded-xl bg-[var(--brand-color,#cc8450)] px-4 text-[14px] font-semibold text-[var(--brand-contrast,#fff)] transition-opacity hover:opacity-90 disabled:opacity-50"
                    >
                        {requestOn.pending ? t("overviewRequesting") : t("overviewListItHere", { community: requestOn.name })}
                    </button>
                </div>
            ) : null}
            {footer}
        </div>
    );
}
