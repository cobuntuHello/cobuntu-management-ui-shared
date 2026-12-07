import { useState, type ReactNode } from "react";
import type { EventExtras, OverviewListing, OverviewStats } from "./types";
import {
    conversion, daysUntil, delta, formatCount, formatMoney, formatPercent,
    isSellable, recentWindows,
} from "./format";
import { EmptyState, ShelfIcon } from "./EmptyState";
import { PayoutsAndFees } from "./PayoutsAndFees";
import { EventPayoutsCard } from "./EventPayoutsCard";
import { NextStep } from "./NextStep";
import { OverviewHero } from "./OverviewHero";
import { StatsStrip } from "./StatsStrip";
import { ListingsTable } from "./ListingsTable";
import { ByCommunityChart } from "./ByCommunityChart";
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
    /** Where a listing row goes when pressed. */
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
     *
     * Offered when nothing carries it yet. Once something does, it is offered
     * again only when `stats.mayCarryMany` (a Premium member's own item) and
     * THIS community is not one of the carriers; otherwise the page states the
     * one-community limit instead of offering a second the API would refuse.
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
    /** Events: opens the Share dialog, from the sales chart before the first sale. */
    onShare?: () => void;
    /**
     * Events: opens the Communities tab, from the sales chart's "See each
     * community". Omitted, the link is not shown.
     */
    onSeeCommunities?: () => void;
}

/**
 * The community taking the commission, for its mark in the money card: the one
 * carrier when exactly one community takes a commission, else none (the card
 * then draws a neutral community mark rather than picking one of several).
 */
function brokerOf(listings: OverviewListing[]): { kind: "community"; name: string; imageUrl: string | null } | null {
    const paid = listings.filter((l) => l.status === "ACTIVE");
    // The one live listing that charges a commission, beside others at 0%:
    // every commission euro came through it (PBN at 8% beside the host's own
    // community at 0%), so it is THE community taking the commission.
    const charging = paid.filter((l) => Number(l.commissionRate ?? 0) > 0);
    if (charging.length === 1) {
        return { kind: "community", name: charging[0].communityName, imageUrl: charging[0].communityIcon ?? null };
    }
    const pool = paid.length > 0 ? paid : listings;
    if (pool.length !== 1) return null;
    const l = pool[0];
    return { kind: "community", name: l.communityName, imageUrl: l.communityIcon ?? null };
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
    /*
     * A Premium member's own item, carried elsewhere but not by this community:
     * offer this one too. Any row here counts as carried, whatever its status
     * (the existing row is what the seller acts on), and without the tag the
     * page cannot tell, so it offers nothing rather than guess.
     */
    const here = requestOn?.communityTag?.toLowerCase();
    const offerAlsoHere = !!stats.mayCarryMany && !!here && listings.length > 0
        && !listings.some((l) => l.communityTag?.toLowerCase() === here);
    const isEvent = stats.kind === "event";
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

    /*
     * THE COMMUNITY FILTER rescopes the page to one listing: its views, sales,
     * gross, what is kept and its own weekly series. Held / due / paid and the
     * fee split are properties of the whole item, not of one listing, so they
     * step aside while a single community is selected rather than showing a
     * whole-item figure under a one-community heading.
     */
    const [scopeId, setScopeId] = useState<string | null>(null);
    const scoped = scopeId ? listings.find((l) => l.listingId === scopeId) ?? null : null;

    const communityTotal = listings.reduce((n, l) => n + (l.communityNet ?? 0), 0);
    const heroValue = scoped
        ? (isCarrier ? scoped.communityNet ?? 0 : scoped.net)
        : isCarrier ? communityTotal : money.net;
    const grossShown = scoped ? scoped.gross : money.gross;
    const viewsShown = scoped ? scoped.views : views.total;
    const soldShown = scoped ? scoped.sold : stats.sold;
    const weeklyShown = scoped ? scoped.weekly ?? [] : weekly;

    const soldWindow = recentWindows(weeklyShown, "sold");
    const viewWindow = recentWindows(weeklyShown, "views");

    const cash = (n: number) => formatMoney(n, money.currency, locale);

    const heroLabel = !role
        ? t("overviewNetEarnings")
        : isCarrier ? t("overviewYourCommunityEarned")
            : role === "community-leader" ? t("overviewCommunityKeeps")
                : role === "co-owner" ? t("overviewOwnerKeeps")
                    : t("overviewYouKeep");

    /* Held is not spendable and paid is already gone: the split, not one figure. */
    const moneyLines = !scoped && !isCarrier ? (
        <div className="flex flex-wrap gap-x-3 gap-y-1 rounded-xl border border-zinc-200/70 bg-white p-3.5 text-[13px] text-zinc-600">
            {money.held > 0 && (
                <span>
                    {t("overviewHeld", { amount: cash(money.held) })}
                    {money.nextPayoutAt && (
                        <> {t("overviewDueOn", {
                            date: new Date(money.nextPayoutAt).toLocaleDateString(locale, { day: "numeric", month: "short" }),
                        })}</>
                    )}
                </span>
            )}
            {money.due > 0 && <span>{t("overviewDue", { amount: cash(money.due) })}</span>}
            {money.paid > 0 && <span>{t("overviewPaid", { amount: cash(money.paid) })}</span>}
            {money.net === 0 && <span>{t("overviewNoEarningsYet")}</span>}
        </div>
    ) : null;

    const viewsDelta = <Delta pct={delta(viewWindow.current, viewWindow.previous)} t={t} locale={locale} />;
    const unitLabel = itemType === "course" ? t("overviewStudents") : isEvent ? t("overviewAttending") : t("overviewSales");

    /*
     * An event shows TWO figures, because they are two questions and they
     * routinely disagree: Attending counts everyone in the room (paid, free,
     * added by hand, the hosts), Tickets sold counts tickets that produced
     * money. A five-host event with one buyer is 6 and 1, and both are true.
     * A product has no attendance and keeps the single figure, with its stock
     * position when the variants are capped.
     */
    const cells = [
        { label: t("overviewTotalViews"), value: formatCount(viewsShown, locale), sub: viewsDelta },
        ...(isEvent && extras?.going !== undefined
            ? [
                {
                    label: t("overviewAttending"),
                    value: formatCount(extras.going, locale),
                    sub: extras.capacity ? t("overviewOfCapacity", { capacity: formatCount(extras.capacity, locale) }) : t("overviewAttendingSub"),
                },
                { label: t("overviewTicketsSold"), value: formatCount(soldShown, locale), sub: t("overviewInLastWeeks", { count: soldWindow.current }) },
            ]
            : [{
                label: unitLabel,
                value: formatCount(soldShown, locale),
                sub: extras?.capacity
                    ? t(isEvent ? "overviewOfCapacity" : "overviewOfStock", { capacity: formatCount(extras.capacity, locale) })
                    : t("overviewInLastWeeks", { count: soldWindow.current }),
            }]),
        { label: t("overviewGrossEarnings"), value: cash(grossShown), sub: t("overviewGrossSub") },
    ];

    /*
     * ── EVENTS: the redesigned Overview (feat/manage-page-redesign) ─────────
     *
     * Four figures and the sales chart. What used to follow moved:
     *   - the per-community table and chart to the Communities tab;
     *   - the earnings hero and the ring of who takes what gave way to one
     *     payouts card beside the chart (EventPayoutsCard).
     * The request to be carried here stays while nobody carries it, since
     * that is the one action an uncarried event needs.
     */
    if (isEvent) {
        const given = stats.given;
        const communities = listings.filter((l) => l.status === "ACTIVE" || l.status === "PAUSED").length;
        const eventCells = [
            {
                icon: "views" as const,
                label: t("overviewPageViews"),
                value: formatCount(views.total, locale),
                sub: communities > 1 ? t("overviewFromCommunities", { count: communities }) : viewsDelta,
            },
            ...(extras?.going !== undefined
                ? [{
                    icon: "attending" as const,
                    label: t("overviewAttending"),
                    value: formatCount(extras.going, locale),
                    sub: extras.capacity ? t("overviewOfCapacity", { capacity: formatCount(extras.capacity, locale) }) : t("overviewAttendingSub"),
                }]
                : []),
            {
                icon: "tickets" as const,
                label: t("overviewTicketsSold"),
                value: formatCount(stats.sold, locale),
                sub: given ? t("overviewPlusGiven", { count: formatCount(given, locale) }) : t("overviewInLastWeeks", { count: soldWindow.current }),
            },
            { icon: "earnings" as const, label: t("overviewGrossEarnings"), value: cash(money.gross), sub: t("overviewGrossSub") },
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
                // Premium is a person's plan: only on a member's event, to its owner.
                premiumHref={stats.ownership === "member" && (!role || role === "owner") ? premiumHref ?? null : null}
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
                {!sellable && <NextStep stats={stats} isEvent={isEvent} t={t} onSelfList={onSelfList} onPublish={onPublish} />}
                <StatsStrip look="cards" cells={eventCells} />
                <div className={payouts ? "grid grid-cols-1 gap-5 md:grid-cols-2" : undefined}>
                    <TicketSalesChart stats={stats} extras={extras} t={t} locale={locale} cash={cash} onSeeCommunities={onSeeCommunities} onShare={onShare} />
                    {payouts}
                </div>
                {requestOn && listings.length === 0 ? (
                    <div className="rounded-[18px] border-2 border-b-4 border-[#efe6dd] bg-white p-4">
                        <p className="text-[14px] font-semibold text-zinc-900">{t("overviewNotCarriedTitle")}</p>
                        <p className="mt-0.5 text-[13px] text-zinc-600">{t("overviewNotCarriedBody", { community: requestOn.name })}</p>
                        <button
                            type="button"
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

    return (
        <div className="space-y-5">
            {/*
              * NOT SELLABLE leads, because it makes every number below it moot.
              * Zeroes across a dashboard read as "no sales"; the truth is that
              * there is nowhere to buy it, and those are different problems with
              * different fixes. See NextStep for the three reasons and why the
              * listing request is not offered here.
              */}
            {!sellable && <NextStep stats={stats} isEvent={isEvent} t={t} onSelfList={onSelfList} onPublish={onPublish} />}

            <OverviewHero
                label={heroLabel}
                value={cash(heroValue)}
                sub={role ? (isCarrier ? t("overviewHeroSubCommunity", { count: soldShown }) : t("overviewHeroSub", { amount: cash(grossShown) })) : undefined}
                details={moneyLines}
                weekly={weeklyShown}
                currency={money.currency}
                locale={locale}
                t={t}
            />

            <StatsStrip cells={cells} />

            {!scoped && <ByCommunityChart listings={listings} range="11" t={t} />}

            <div>
                {listings.length === 0 ? (
                    /*
                      * A DIFFERENT sentence from the next-step card above, which
                      * has already said nobody can buy it. Repeating that line
                      * here says the same thing twice on one screen; this says
                      * what the section itself is for.
                      */
                    <EmptyState
                        icon={<ShelfIcon />}
                        title={t("overviewNoListingsTitle")}
                        body={t("overviewNoListingsHere")}
                    />
                ) : (
                    <ListingsTable
                        listings={listings}
                        viewerRole={role}
                        scopeId={scopeId}
                        onScope={setScopeId}
                        listingHref={listingHref}
                        t={t}
                        locale={locale}
                        cash={cash}
                    />
                )}

                {/*
                  * WHERE ELSE IT CAN BE LISTED, AND THE PAGE SAYS SO EITHER WAY.
                  *
                  * A control that promises what the rule forbids is worse than no
                  * control at all, because the refusal arrives after the click. So
                  * the offer follows the server's rule: nothing carrying it, or a
                  * Premium member's item (`mayCarryMany`) not yet carried HERE:
                  * one button for THIS community. Carried and not allowed more:
                  * the limit, stated, with nothing to press against it. There is
                  * one such button, not one per missing community.
                  */}
                {requestOn && (listings.length === 0 || offerAlsoHere) ? (
                    <div className="mt-4 rounded-xl border border-zinc-200/70 bg-white p-4">
                        <p className="text-[14px] font-semibold text-zinc-900">
                            {listings.length === 0
                                ? t("overviewNotCarriedTitle")
                                : t("overviewAlsoHereTitle", { community: requestOn.name })}
                        </p>
                        <p className="mt-0.5 text-[13px] text-zinc-500">
                            {listings.length === 0
                                ? t("overviewNotCarriedBody", { community: requestOn.name })
                                : t("overviewAlsoHereBody", { community: requestOn.name })}
                        </p>
                        <button
                            type="button"
                            disabled={requestOn.pending}
                            onClick={requestOn.onRequest}
                            className="mt-3 cursor-pointer rounded-lg bg-zinc-900 px-3.5 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                        >
                            {requestOn.pending
                                ? t("overviewRequesting")
                                : t("overviewListItHere", { community: requestOn.name })}
                        </button>
                    </div>
                ) : listings.length > 0 && !stats.mayCarryMany ? (
                    <p className="mt-4 text-[12.5px] text-zinc-500">{t("overviewOneCommunityOnly")}</p>
                ) : null}
            </div>

            {/*
              * WHERE THE MONEY GOES. The whole item's split, so it steps aside
              * for a single-community view, and for a carrier, who is not party
              * to the seller's own fees and payout. Renders itself only when the
              * backend sends the split, so an older payload shows the rest as
              * before.
              */}
            {!scoped && !isCarrier && (
                <PayoutsAndFees
                    money={money}
                    ownership={stats.ownership}
                    rates={stats.rates}
                    destination={stats.destination}
                    t={t}
                    cash={cash}
                    locale={locale}
                    owner={stats.owner ? { kind: stats.owner.kind, name: stats.owner.name, imageUrl: stats.owner.imageUrl } : null}
                    broker={brokerOf(listings)}
                    connectStripeHref={stripeHref}
                    kind={stats.kind}
                    sold={stats.sold}
                />
            )}

            {footer}
        </div>
    );
}
